import React from 'react';
import {
  BookOpen,
  Clock,
  Droplets,
  Dumbbell,
  Footprints,
  Heart,
  Leaf,
  Moon,
  Shield,
  Star,
  Sun,
  Target,
  Zap,
} from 'lucide-react';
import { HabitIcon } from '../types/habit';

interface HabitIconBadgeProps {
  icon: HabitIcon;
  className?: string;
}

export const HabitIconBadge: React.FC<HabitIconBadgeProps> = ({
  icon,
  className = 'w-4 h-4',
}) => {
  switch (icon) {
    case 'moon':
      return <Moon className={className} />;
    case 'footprints':
      return <Footprints className={className} />;
    case 'leaf':
      return <Leaf className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'droplet':
      return <Droplets className={className} />;
    case 'dumbbell':
      return <Dumbbell className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'sun':
      return <Sun className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'target':
      return <Target className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'clock':
      return <Clock className={className} />;
    case 'shield':
      return <Shield className={className} />;
    default:
      return <Target className={className} />;
  }
};
