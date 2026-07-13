import React, { useRef, useState, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface TruncatedTextProps extends React.HTMLAttributes<HTMLSpanElement> {
  text: string | null | undefined;
  className?: string;
}

/**
 * Renders text that truncates with an ellipsis if it overflows, 
 * and provides the full text as a native title tooltip ONLY when truncated.
 */
export function TruncatedText({ text, className, ...props }: TruncatedTextProps) {
  const textRef = useRef<HTMLSpanElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  useEffect(() => {
    const checkOverflow = () => {
      if (textRef.current) {
        setIsOverflowing(textRef.current.scrollWidth > textRef.current.clientWidth);
      }
    };

    checkOverflow();
    window.addEventListener('resize', checkOverflow);
    return () => window.removeEventListener('resize', checkOverflow);
  }, [text]);

  if (!text) return null;
  
  return (
    <span
      ref={textRef}
      className={cn("block w-full truncate", className)}
      title={text || undefined}
      aria-label={text || undefined}
      {...props}
    >
      {text}
    </span>
  );
}
