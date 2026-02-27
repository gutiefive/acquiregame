"use client";

/**
 * A physical tile piece - used in hand and on the board.
 * Styled to look like a real Acquire tile.
 */

type TilePieceProps = {
  tileId: string;
  chainColor?: string;
  chainInitial?: string;
  isFounded?: boolean;
  size?: "sm" | "md" | "lg";
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  as?: "button" | "div";
  className?: string;
};

const sizeClasses = {
  sm: "h-8 w-8 text-[10px]",
  md: "h-11 w-11 text-xs",
  lg: "h-14 w-14 text-sm",
};

export function TilePiece({
  tileId,
  chainColor,
  chainInitial,
  isFounded,
  size = "md",
  selected,
  disabled,
  onClick,
  as: Component = "button",
  className = "",
}: TilePieceProps) {
  const isInteractive = Component === "button" && !!onClick;

  return (
    <Component
      type={Component === "button" ? "button" : undefined}
      onClick={onClick}
      disabled={disabled}
      className={`
        relative flex flex-col items-center justify-center rounded-lg font-bold
        shadow-[3px_3px_6px_rgba(0,0,0,0.2)] transition-all duration-150
        border-2 border-stone-400/30
        ${sizeClasses[size]}
        ${chainColor ? "text-white" : "bg-stone-100 text-stone-800"}
        ${selected ? "ring-2 ring-amber-500 ring-offset-2 scale-110 z-10 shadow-xl -translate-y-0.5" : ""}
        ${isInteractive && !disabled ? "hover:scale-105 hover:shadow-lg cursor-pointer active:scale-95" : ""}
        ${disabled ? "opacity-60 cursor-not-allowed" : ""}
        ${className}
      `}
      style={chainColor ? { backgroundColor: chainColor } : undefined}
    >
      <span className="leading-tight">{tileId}</span>
      {chainInitial && !isFounded && (
        <span className="absolute bottom-1 text-[0.55em] font-medium opacity-90">{chainInitial}</span>
      )}
      {isFounded && (
        <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[10px] text-white font-bold shadow">
          ?
        </span>
      )}
    </Component>
  );
}
