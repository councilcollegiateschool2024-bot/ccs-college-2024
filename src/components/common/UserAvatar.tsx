import React, { useState, useEffect } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { User, Camera } from 'lucide-react';

export interface UserAvatarProps {
  type: 'student' | 'teacher' | 'staff';
  id?: string;
  name: string;
  photoUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | number;
  className?: string;
  border?: boolean;
  onClick?: () => void;
  showEditBadge?: boolean;
  onEditClick?: () => void;
  shape?: 'circle' | 'rounded';
}

const sizeClasses: Record<string, { container: string; text: string; icon: string }> = {
  xs: { container: 'w-6 h-6', text: 'text-[10px]', icon: 'w-3 h-3' },
  sm: { container: 'w-8 h-8', text: 'text-xs', icon: 'w-4 h-4' },
  md: { container: 'w-10 h-10', text: 'text-sm', icon: 'w-5 h-5' },
  lg: { container: 'w-14 h-14', text: 'text-lg', icon: 'w-7 h-7' },
  xl: { container: 'w-20 h-20', text: 'text-2xl', icon: 'w-10 h-10' },
  '2xl': { container: 'w-28 h-28', text: 'text-3xl', icon: 'w-14 h-14' },
};

const sanitizePhotoUrl = (url?: string): string | undefined => {
  if (!url) return undefined;
  if (url.includes('images.unsplash.com')) return undefined;
  return url;
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  type,
  id,
  name,
  photoUrl: propPhotoUrl,
  size = 'md',
  className = '',
  border = true,
  onClick,
  showEditBadge = false,
  onEditClick,
  shape = 'circle',
}) => {
  const { studentPhotos, teacherPhotos, headteacherProfile } = useSchool();
  const [imageError, setImageError] = useState(false);

  const rawResolved =
    id && type === 'student'
      ? studentPhotos[id] || propPhotoUrl
      : id && (type === 'teacher' || type === 'staff')
      ? teacherPhotos[id] || (id === 't-1' ? headteacherProfile?.photoUrl : undefined) || propPhotoUrl
      : propPhotoUrl;

  const resolvedPhoto = sanitizePhotoUrl(rawResolved);

  useEffect(() => {
    setImageError(false);
  }, [resolvedPhoto]);

  const sizeStyle = typeof size === 'number' ? { width: `${size}px`, height: `${size}px` } : undefined;
  const sizeClass = typeof size === 'string' ? sizeClasses[size] || sizeClasses.md : { container: '', text: 'text-sm', icon: 'w-5 h-5' };

  const borderClass = border
    ? type === 'teacher'
      ? 'border-2 border-indigo-300 ring-1 ring-indigo-200'
      : type === 'staff'
      ? 'border-2 border-amber-300 ring-1 ring-amber-200'
      : 'border-2 border-emerald-300 ring-1 ring-emerald-200'
    : '';

  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-2xl';

  return (
    <div
      style={sizeStyle}
      onClick={onClick}
      className={`relative inline-flex items-center justify-center flex-shrink-0 select-none overflow-hidden ${shapeClass} ${
        typeof size === 'string' ? sizeClass.container : ''
      } ${borderClass} ${onClick ? 'cursor-pointer hover:opacity-90 transition-opacity' : ''} ${className}`}
      title={name}
    >
      {resolvedPhoto && !imageError ? (
        <img
          src={resolvedPhoto}
          alt={name}
          onError={() => setImageError(true)}
          className={`w-full h-full object-cover object-top ${shapeClass}`}
        />
      ) : (
        <div
          className={`w-full h-full flex items-center justify-center text-white shadow-inner ${
            type === 'teacher'
              ? 'bg-gradient-to-br from-indigo-700 via-indigo-800 to-slate-900'
              : 'bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800'
          }`}
        >
          <User className={`${sizeClass.icon} opacity-90`} />
        </div>
      )}

      {showEditBadge && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onEditClick) onEditClick();
            else if (onClick) onClick();
          }}
          title="ছবি পরিবর্তন বা আপলোড করুন"
          className="absolute bottom-0 right-0 p-1 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-full shadow-md transition-transform hover:scale-110 border border-white"
        >
          <Camera className="w-3 h-3" />
        </button>
      )}
    </div>
  );
};
