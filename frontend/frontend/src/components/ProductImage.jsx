import { useEffect, useMemo, useState } from 'react';
import api from '../api/axios';

export default function ProductImage({ imageUrl, imageFile, alt, variant = '' }) {
    const localSource = useMemo(
        () => imageFile ? URL.createObjectURL(imageFile) : '',
        [imageFile]
    );
    const [remoteImage, setRemoteImage] = useState({ url: '', source: '', failed: false });

    useEffect(() => {
        let active = true;
        let objectUrl = '';
        if (!imageUrl) {
            return undefined;
        }

        api.get(imageUrl, { responseType: 'blob' })
            .then((response) => {
                objectUrl = URL.createObjectURL(response.data);
                if (active) {
                    setRemoteImage({ url: imageUrl, source: objectUrl, failed: false });
                } else {
                    URL.revokeObjectURL(objectUrl);
                }
            })
            .catch(() => {
                if (active) {
                    setRemoteImage({ url: imageUrl, source: '', failed: true });
                }
            });

        return () => {
            active = false;
            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [imageUrl]);

    useEffect(() => () => {
        if (localSource) {
            URL.revokeObjectURL(localSource);
        }
    }, [localSource]);

    const source = localSource || (remoteImage.url === imageUrl ? remoteImage.source : '');
    const failed = remoteImage.url === imageUrl && remoteImage.failed;
    const placeholder = failed
        ? 'Image unavailable'
        : imageUrl
            ? 'Loading image...'
            : 'No image';

    return (
        <div className={`product-image-frame ${variant}`}>
            {source ? (
                <img className="product-image" src={source} alt={alt} />
            ) : (
                <div className="product-image-placeholder" role="img" aria-label={`${alt}: ${placeholder}`}>
                    {placeholder}
                </div>
            )}
        </div>
    );
}
