import { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { getApiErrorMessage } from '../api/errors';
import { AuthContext } from '../context/auth-context';
import { CartContext } from '../context/cart-context';
import AppHeader from '../components/AppHeader';
import { formatCurrency } from '../utils/currency';

export default function BuyerCart() {
    const { cart, setQuantity, removeFromCart, clearCart } = useContext(CartContext);
    const { user, logout } = useContext(AuthContext);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [orderId, setOrderId] = useState(null);
    const navigate = useNavigate();

    const total = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

    const handleBuy = async () => {
        setError('');
        setSubmitting(true);
        try {
            const response = await api.post('orders/', {
                items: cart.map((item) => ({
                    product_id: item.productId,
                    quantity: item.quantity,
                })),
            });
            setOrderId(response.data.id);
            clearCart();
        } catch (requestError) {
            setError(getApiErrorMessage(requestError, 'Your order could not be placed. Please try again.'));
        } finally {
            setSubmitting(false);
        }
    };

    const handleLogout = () => {
        clearCart();
        logout();
        navigate('/buyer/login');
    };

    return (
        <main className="app-shell">
            <AppHeader homePath="/shop" label="Stockroom shop">
                <span className="user-badge">Hi, {user?.username}</span>
                <Link className="button button-quiet" to="/shop">Continue shopping</Link>
                <button className="button button-quiet" onClick={handleLogout}>Log out</button>
            </AppHeader>

            <section className="product-form-page cart-page">
                <div className="page-heading">
                    <div>
                        <p className="eyebrow">YOUR CART</p>
                        <h1>Ready when you are</h1>
                        <p className="page-subtitle">Review your items. Stock is reduced when you place the order.</p>
                    </div>
                </div>

                {orderId && (
                    <div className="notice notice-success" role="status">
                        Order #{orderId} placed successfully. Inventory has been updated.
                    </div>
                )}
                {error && <div className="notice notice-error" role="alert">{error}</div>}

                {cart.length === 0 ? (
                    <section className="product-form-panel cart-empty">
                        <h2>Your cart is empty</h2>
                        <p className="form-intro">Browse the shop and add a few products to get started.</p>
                        <Link className="button button-primary" to="/shop">Browse products</Link>
                    </section>
                ) : (
                    <section className="product-form-panel">
                        <div className="cart-list">
                            {cart.map((item) => (
                                <article className="cart-item" key={item.productId}>
                                    <div className="cart-item-info">
                                        <h2>{item.name}</h2>
                                        <span className="sku-tag">{item.sku}</span>
                                        <p>{formatCurrency(item.unitPrice)} each</p>
                                    </div>
                                    <div className="cart-item-actions">
                                        <label className="quantity-control">
                                            <span className="sr-only">Quantity for {item.name}</span>
                                            <button
                                                type="button"
                                                aria-label={`Decrease ${item.name} quantity`}
                                                onClick={() => setQuantity(item.productId, item.quantity - 1)}
                                            >−</button>
                                            <span>{item.quantity}</span>
                                            <button
                                                type="button"
                                                aria-label={`Increase ${item.name} quantity`}
                                                disabled={item.quantity >= item.availableQuantity}
                                                onClick={() => setQuantity(item.productId, item.quantity + 1)}
                                            >+</button>
                                        </label>
                                        <strong>{formatCurrency(item.unitPrice * item.quantity)}</strong>
                                        <button className="text-button text-danger" onClick={() => removeFromCart(item.productId)}>
                                            Remove
                                        </button>
                                    </div>
                                </article>
                            ))}
                        </div>
                        <div className="cart-summary">
                            <span>Total</span>
                            <strong>{formatCurrency(total)}</strong>
                        </div>
                        <div className="form-actions">
                            <Link className="button button-quiet" to="/shop">Continue shopping</Link>
                            <button className="button button-primary" onClick={handleBuy} disabled={submitting}>
                                {submitting ? 'Placing order...' : `Buy now · ${formatCurrency(total)}`}
                            </button>
                        </div>
                    </section>
                )}
            </section>
        </main>
    );
}
