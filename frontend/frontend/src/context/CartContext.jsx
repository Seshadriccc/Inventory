import { useEffect, useState } from 'react';
import { CartContext } from './cart-context';

const readStoredCart = () => {
    try {
        const stored = JSON.parse(localStorage.getItem('buyer_cart') || '[]');
        return Array.isArray(stored) ? stored : [];
    } catch {
        return [];
    }
};

export function CartProvider({ children }) {
    const [cart, setCart] = useState(readStoredCart);

    // The cart is saved in this browser; the server changes stock only at checkout.
    useEffect(() => {
        localStorage.setItem('buyer_cart', JSON.stringify(cart));
    }, [cart]);

    const addToCart = (product) => {
        const availableQuantity = Number(product.quantity);
        const currentItem = cart.find((item) => item.productId === product.id);
        if (currentItem && currentItem.quantity >= availableQuantity) {
            return false;
        }

        const cartItem = {
            productId: product.id,
            name: product.name,
            sku: product.sku,
            unitPrice: Number(product.price),
            availableQuantity,
            quantity: 1,
        };
        setCart((currentCart) => {
            const existing = currentCart.find((item) => item.productId === product.id);
            if (existing) {
                return currentCart.map((item) =>
                    item.productId === product.id
                        ? { ...item, quantity: Math.min(item.quantity + 1, availableQuantity) }
                        : item
                );
            }
            return [...currentCart, cartItem];
        });
        return true;
    };

    const setQuantity = (productId, quantity) => {
        if (quantity < 1) {
            setCart((currentCart) => currentCart.filter((item) => item.productId !== productId));
            return;
        }
        setCart((currentCart) =>
            currentCart.map((item) =>
                item.productId === productId
                    ? { ...item, quantity: Math.min(quantity, item.availableQuantity) }
                    : item
            )
        );
    };

    const removeFromCart = (productId) => {
        setCart((currentCart) => currentCart.filter((item) => item.productId !== productId));
    };

    const clearCart = () => setCart([]);

    return (
        <CartContext.Provider value={{ cart, addToCart, setQuantity, removeFromCart, clearCart }}>
            {children}
        </CartContext.Provider>
    );
}
