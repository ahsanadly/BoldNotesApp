import React from 'react';
import PosthogWrapper from './PosthogWrapper';

export function withPosthog<T extends object>(
    Component: React.ComponentType<T>
): React.ComponentType<T> {
    const WrappedComponent = React.forwardRef<any, T>((props, ref) => (
        <PosthogWrapper>
            <Component {...props} ref={ref} />
        </PosthogWrapper>
    ));

    // Preserve the display name for debugging
    WrappedComponent.displayName = `withPosthog(${Component.displayName || Component.name})`;

    return WrappedComponent;
} 