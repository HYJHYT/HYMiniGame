// 扫描完整JSON对象，正确处理字符串中的大括号与转义，避免误删后面的自然语言。
function jsonEnd(text: string, start: number): number {
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === "{") depth++;
    else if (char === "}" && --depth === 0) return i + 1;
  }
  return -1;
}

// 忽略对象键顺序比较工具结果，普通业务JSON不在过滤范围内。
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

// 只清理文本，不解析或执行文本中的工具指令；真正执行仍要求结构化tool_calls。
export function userReplyText(
  text: string | null,
  toolResults: unknown[] = [],
): string {
  if (!text) return "";
  let clean = text.replace(
    /<\s*[|｜]\s*DSML\s*[|｜]\s*(tool_calls|calls|invoke|parameter)\b[^>]*>[\s\S]*?(?:<\s*\/\s*[|｜]\s*DSML\s*[|｜]\s*\1\s*>|$)/gi,
    "",
  );
  // 截断或未知协议片段不展示，避免剩余参数和值漏出。
  clean = clean.replace(/<\s*\/?\s*[|｜]\s*DSML\b[\s\S]*$/gi, "");
  const marker = /实际工具结果\s*[:：]\s*(?:```(?:json)?\s*)?/gi;
  let match: RegExpExecArray | null;
  while ((match = marker.exec(clean))) {
    const start = match.index + match[0].length;
    const end = clean[start] === "{" ? jsonEnd(clean, start) : -1;
    if (end < 0) {
      clean = clean.slice(0, match.index);
      break;
    }
    const fence = /^\s*```/.exec(clean.slice(end));
    clean =
      clean.slice(0, match.index) + clean.slice(end + (fence?.[0].length ?? 0));
    marker.lastIndex = match.index;
  }
  // 模型即使省略前缀，也不能照抄本轮真实工具结果或其data字段。
  const hidden = new Set<string>();
  for (const result of toolResults) {
    hidden.add(canonical(result));
    if (result && typeof result === "object" && "data" in result)
      hidden.add(canonical((result as { data: unknown }).data));
  }
  let cursor = 0;
  while (hidden.size && (cursor = clean.indexOf("{", cursor)) !== -1) {
    const end = jsonEnd(clean, cursor);
    if (end < 0) {
      if (/^\{\s*"ok"\s*:\s*(?:true|false)\s*,/.test(clean.slice(cursor)))
        clean = clean.slice(0, cursor);
      break;
    }
    try {
      if (hidden.has(canonical(JSON.parse(clean.slice(cursor, end))))) {
        clean = clean.slice(0, cursor) + clean.slice(end);
        continue;
      }
    } catch {
      /* 非JSON的大括号属于普通文本，保留原文。 */
    }
    cursor = end;
  }
  return clean
    .replace(/```[\w-]*\s*```/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
