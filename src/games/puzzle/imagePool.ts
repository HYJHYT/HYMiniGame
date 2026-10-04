// 图片通过构建工具自动收集；增加文件后无需手工修改清单。
const files = import.meta.glob("./images/**/*", {
  eager: true,
  // 图片单独作为文件加载，避免小图内联到游戏脚本里。
  query: "?url&no-inline",
  import: "default",
}) as Record<string, string>;
export const images = Object.entries(files)
  .filter(([path]) => /\.(png|jpe?g|webp|avif|svg)$/i.test(path))
  .map(([, url]) => url);
// 预加载并验证图片尺寸，损坏或超时的文件交给调用方跳过。
function usable(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new Image();
    // 收束加载结果，释放监听及超时任务。
    function finish(ok: boolean): void {
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      resolve(ok);
    }
    const timer = setTimeout(() => finish(false), 8000);
    image.onload = () =>
      finish(image.naturalWidth > 0 && image.naturalHeight > 0);
    image.onerror = () => finish(false);
    image.src = url;
  });
}
// 随机尝试图片，多张可用时避免连续重复；失败图片自动跳过。
export async function pickImage(previous = ""): Promise<string | null> {
  const pool = images.filter((url) => url !== previous);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  if (images.includes(previous)) pool.push(previous);
  for (const url of pool) if (await usable(url)) return url;
  return null;
}
