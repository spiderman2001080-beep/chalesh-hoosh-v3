import {
  Atom,
  Brain,
  Clapperboard,
  Gamepad2,
  Globe2,
  Landmark,
  Lightbulb,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { SelectionCategoryId } from '../types/game';

interface CategoryIconProps {
  category: SelectionCategoryId;
  className?: string;
}

export function CategoryIcon({ category, className = 'w-7 h-7' }: CategoryIconProps) {
  switch (category) {
    case 'general':
      return <Lightbulb className={className} strokeWidth={2.4} />;
    case 'science':
      return <Atom className={className} strokeWidth={2.4} />;
    case 'geography':
      return <Globe2 className={className} strokeWidth={2.4} />;
    case 'history':
      return <Landmark className={className} strokeWidth={2.4} />;
    case 'movies':
      return <Clapperboard className={className} strokeWidth={2.4} />;
    case 'games':
      return <Gamepad2 className={className} strokeWidth={2.4} />;
    case 'riddles':
      return <Brain className={className} strokeWidth={2.4} />;
    case 'sports':
      return <Trophy className={className} strokeWidth={2.4} />;
    case 'mixed':
    default:
      return <Sparkles className={className} strokeWidth={2.4} />;
  }
}
