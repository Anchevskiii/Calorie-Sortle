import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, GripVertical, X } from 'lucide-react';
import { GameFoodItem } from '@/interfaces/game.interface';

interface SortableFoodCardProps {
  food: GameFoodItem;
  index: number;
  disabled: boolean;
  revealedValue?: number;
  unit?: string;
  isCorrectPosition?: boolean;
}

export function SortableFoodCard({
  food,
  index,
  disabled,
  revealedValue,
  unit,
  isCorrectPosition,
}: SortableFoodCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: food.id,
    disabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  let borderClass = 'border-stone-200 bg-white';
  if (isCorrectPosition === true) {
    borderClass = 'border-emerald-300 bg-emerald-50/40';
  } else if (isCorrectPosition === false) {
    borderClass = 'border-red-300 bg-red-50/40';
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 transition-shadow ${borderClass} ${
        isDragging ? 'z-10 shadow-md ring-1 ring-stone-900/10' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={disabled}
          aria-label={`Premakni ${food.nameSl}`}
          className={`rounded p-1 text-stone-400 ${
            disabled
              ? 'cursor-default opacity-40'
              : 'cursor-grab hover:bg-stone-100 hover:text-stone-700 active:cursor-grabbing'
          }`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <span className="w-5 text-xs font-medium text-stone-400">{index + 1}.</span>

        {food.emoji && <span className="text-base" aria-hidden="true">{food.emoji}</span>}

        <p className="text-sm font-medium text-stone-900">{food.nameSl}</p>
      </div>

      {revealedValue !== undefined && (
        <div className="flex items-center gap-2 text-right">
          <span className="font-mono text-sm font-semibold text-stone-900">
            {revealedValue}{' '}
            <span className="font-sans text-xs font-normal text-stone-500">{unit} / 100 g</span>
          </span>
          {isCorrectPosition === true && <Check className="h-4 w-4 text-emerald-700" />}
          {isCorrectPosition === false && <X className="h-4 w-4 text-red-700" />}
        </div>
      )}
    </div>
  );
}
