interface LoadingProps {
  text?: string;
}

const Loading = ({ text = 'Đang tải...' }: LoadingProps) => {
  return (
    <div className="flex min-h-[200px] items-center justify-center" role="status" aria-live="polite">
      <div className="flex motion-safe:animate-[fade-scale-in_220ms_var(--ease-enter)] flex-col items-center gap-3">
        <div className="qltd-loading-spinner h-8 w-8 motion-safe:animate-spin rounded-full border-[2.5px] border-slate-200 border-t-jade-600" />
        <p className="text-[13px] text-slate-500">{text}</p>
      </div>
    </div>
  );
};

export default Loading;
