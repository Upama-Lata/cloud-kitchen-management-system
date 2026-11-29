import React, { useState } from 'react';
import { FALLBACK_FOOD_IMAGE } from '../../data/foodImages';

export default function FoodImage({ src, alt, className = '' }) {
  const [imgSrc, setImgSrc] = useState(src || FALLBACK_FOOD_IMAGE);

  React.useEffect(() => {
    setImgSrc(src || FALLBACK_FOOD_IMAGE);
  }, [src]);

  return (
    <img
      src={imgSrc}
      alt={alt}
      loading="lazy"
      onError={() => {
        if (imgSrc !== FALLBACK_FOOD_IMAGE) {
          setImgSrc(FALLBACK_FOOD_IMAGE);
        }
      }}
      className={className}
    />
  );
}
