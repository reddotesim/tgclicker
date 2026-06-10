

interface TonIconProps {
  className?: string;
  fillColor?: string;
  circleColor?: string;
  withCircle?: boolean;
}

export function TonIcon({
  className = 'w-5 h-5',
  fillColor = '#24A1DE',
  circleColor = '#FFFFFF',
  withCircle = true,
}: TonIconProps) {
  if (withCircle) {
    return (
      <svg
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="12" cy="12" r="12" fill={circleColor} />
        <path
          d="M16.64 8.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.2-.02-.08.02-1.3 0.83-3.68 2.44-.35.24-.66.36-.94.35-.32-.01-.93-.18-1.38-.33-.56-.18-1-.28-.96-.59.02-.16.24-.33.66-.51 2.58-1.12 4.3-1.86 5.16-2.22 2.46-.99 2.97-1.17 3.3-.17.07.22.11.47.09.73z"
          fill={fillColor}
        />
      </svg>
    );
  }

  // Raw paper plane only (transparent background)
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M16.64 8.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.2-.02-.08.02-1.3 0.83-3.68 2.44-.35.24-.66.36-.94.35-.32-.01-.93-.18-1.38-.33-.56-.18-1-.28-.96-.59.02-.16.24-.33.66-.51 2.58-1.12 4.3-1.86 5.16-2.22 2.46-.99 2.97-1.17 3.3-.17.07.22.11.47.09.73z"
        fill={fillColor || 'currentColor'}
      />
    </svg>
  );
}

export default TonIcon;
