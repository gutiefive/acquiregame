"use client";

import { TilePiece } from "./TilePiece";
import type { ChainId } from "@/lib/engine/types";
import { CHAIN_INFO } from "@/lib/engine/types";

type BoardCellProps = {
  tileId: string;
  cellValue?: ChainId | "founded";
  isPlaceTarget?: boolean;
  isHQ?: boolean;
  isPendingFounding?: boolean;
  onClick?: () => void;
};

export function BoardCell({ tileId, cellValue, isPlaceTarget, isHQ, isPendingFounding, onClick }: BoardCellProps) {
  const isEmpty = !cellValue;
  const chainColor = cellValue && cellValue !== "founded" ? CHAIN_INFO[cellValue as ChainId]?.color : undefined;
  const chainInitial = cellValue && cellValue !== "founded" ? cellValue.charAt(0).toUpperCase() : undefined;
  const showHQBuilding = isHQ || (cellValue === "founded" && isPendingFounding);
  const Component = onClick ? "button" : "div";

  return (
    <Component
      {...(Component === "button" ? { type: "button" as const, onClick } : {})}
      className={`
        relative flex aspect-square min-w-0 items-center justify-center rounded-lg p-0.5
        shadow-[inset_0_1px_2px_rgba(255,255,255,0.3)]
        ${isEmpty ? "bg-stone-300/90 hover:bg-stone-400/90" : "bg-stone-400/50"}
        ${isPlaceTarget ? "ring-2 ring-amber-500 ring-offset-1 bg-amber-200/90 shadow-inner animate-[tile-place-flash_0.5s_ease-out]" : ""}
        transition-all duration-150
        ${Component === "button" ? "focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer" : ""}
      `}
    >
      {isEmpty ? (
        <span className="text-[10px] text-stone-500 font-medium select-none">{tileId}</span>
      ) : (
        <TilePiece
          tileId={tileId}
          chainColor={showHQBuilding && !chainColor ? "#B8860B" : chainColor}
          chainInitial={chainInitial}
          isFounded={cellValue === "founded" && !isPendingFounding}
          isHQ={showHQBuilding}
          size="sm"
          as="div"
          className="shadow-[2px_2px_4px_rgba(0,0,0,0.25)]"
        />
      )}
    </Component>
  );
}
