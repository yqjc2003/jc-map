/**
 * 加载状态指示器
 */

interface LoadingProps {
  text?: string;
}

export function Loading({ text = "加载中…" }: LoadingProps) {
  return (
    <div className="loading-overlay">
      <div className="loading-spinner" />
      <span>{text}</span>
    </div>
  );
}
