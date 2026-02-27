"use client";

/**
 * A physical tile piece - used in hand and on the board.
 * HQ = chain headquarters (founding tile). Normal = regular chain tiles.
 */

type TilePieceProps = {
  tileId: string;
  chainColor?: string;
  chainInitial?: string;
  isFounded?: boolean;
  isHQ?: boolean;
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
  isHQ = false,
  size = "md",
  selected,
  disabled,
  onClick,
  as: Component = "button",
  className = "",
}: TilePieceProps) {
  const isInteractive = Component === "button" && !!onClick;

  if (isHQ && chainColor && !isFounded) {
    return (
      <Component
        type={Component === "button" ? "button" : undefined}
        onClick={onClick}
        disabled={disabled}
        className={`
          relative flex flex-col items-center justify-end overflow-visible transition-all duration-150
          ${sizeClasses[size]}
          ${selected ? "ring-2 ring-amber-500 ring-offset-2 scale-110 z-10 -translate-y-0.5" : ""}
          ${isInteractive && !disabled ? "hover:scale-105 cursor-pointer active:scale-95" : ""}
          ${disabled ? "opacity-60 cursor-not-allowed" : ""}
          ${className}
        `}
      >
        {/* 3D HQ building - stacked tower with strong depth (Acquire plastic HQ style) */}
        <div className="relative w-full h-full flex flex-col items-center justify-end gap-0">
          {/* Spire - peaked roof */}
          <div
            className="w-1/2 h-[18%] min-h-[3px] shrink-0"
            style={{
              background: `linear-gradient(180deg, ${chainColor} 50%, rgba(0,0,0,0.4) 100%)`,
              clipPath: "polygon(50% 0%, 100% 100%, 0% 100%)",
              boxShadow: "0 1px 3px rgba(0,0,0,0.4)",
            }}
          />
          {/* Tower body - main block with 3D bevel */}
          <div
            className="w-[80%] flex-1 min-h-[14px] flex flex-col items-center justify-center rounded-t shrink-0"
            style={{
              backgroundColor: chainColor,
              boxShadow:
                "inset 2px 2px 3px rgba(255,255,255,0.35), inset -2px -2px 3px rgba(0,0,0,0.2), 3px 4px 6px rgba(0,0,0,0.45)",
            }}
          >
            <span className="text-[0.52em] font-bold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)] leading-tight">
              {tileId}
            </span>
            <span className="text-[0.26em] font-bold text-white mt-0.5 px-1 rounded bg-black/30">HQ</span>
          </div>
          {/* Base - wider platform */}
          <div
            className="w-full h-[20%] min-h-[4px] rounded-b shrink-0"
            style={{
              backgroundColor: chainColor,
              boxShadow: "inset 0 1px 2px rgba(255,255,255,0.25), 2px 3px 5px rgba(0,0,0,0.4)",
            }}
          />
        </div>
      </Component>
    );
  }

  return (
    <Component
      type={Component === "button" ? "button" : undefined}
      onClick={onClick}
      disabled={disabled}
      className={`
        relative flex flex-col items-center justify-center rounded font-bold
        shadow-[2px_2px_4px_rgba(0,0,0,0.2)] transition-all duration-150
        border border-stone-500/40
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
