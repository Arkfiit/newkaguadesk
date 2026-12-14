import React, { useEffect, useState } from 'react';

interface FastImageProps {
  src?: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  priority?: boolean;
  fallback?: React.ReactNode;
}

export function FastImage({
  src,
  alt,
  className = 'h-full w-full object-cover',
  wrapperClassName = '',
  priority = false,
  fallback = null,
}: FastImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [src]);

  const trimmed = src?.trim();
  if (!trimmed || failed || trimmed.startsWith('uploaded://')) {
    return <>{fallback}</>;
  }

  return (
    <div className={`relative overflow-hidden bg-slate-100 ${wrapperClassName}`}>
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-slate-100 via-slate-200/70 to-slate-100"
        />
      )}
      <img
        src={trimmed}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`${className} transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}
