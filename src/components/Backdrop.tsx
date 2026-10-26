/**
 * 全站背景的洛托姆浮水印（素材取自店家手冊 reference/manuel.pdf）。
 * 固定在右下角、低透明度、不接收點擊；手機版避開底部導覽列。
 * 要換圖只要替換 public/images/rotom.png。
 */
export function Backdrop() {
  return (
    <img
      src="/images/rotom.png"
      alt=""
      aria-hidden
      draggable={false}
      className="pointer-events-none fixed -right-6 bottom-20 -z-10 w-[60vw] max-w-[380px] opacity-[0.14] select-none lg:right-6 lg:bottom-6 lg:w-[34vw] lg:max-w-[560px] lg:opacity-[0.12] dark:opacity-[0.09]"
    />
  );
}
