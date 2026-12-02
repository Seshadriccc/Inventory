import { useContext, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { AuthContext } from '../context/auth-context';
import { CartContext } from '../context/cart-context';
import AppHeader from '../components/AppHeader';
import { formatCurrency } from '../utils/currency';
import ProductImage from '../components/ProductImage';
import AssistantChat from '../components/AssistantChat';

export default function BuyerShop() {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const { user, logout } = useContext(AuthContext);
    const { cart, addToCart, clearCart } = useContext(CartContext);
    const navigate = useNavigate();

    useEffect(() => {
        let active = true;
        api.get('shop/products/')
            .then((response) => {
                if (active) {
                    setProducts(response.data);
                }
            })
            .catch(() => {
                if (active) {
                    setError('We could not load products. Please try again.');
                }
            })
            .finally(() => {
                if (active) {
                    setLoading(false);
                }
            });

        return () => {
            active = false;
        };
    }, []);

    const handleRetry = async () => {
        setError('');
        setLoading(true);
        try {
            const response = await api.get('shop/products/');
            setProducts(response.data);
        } catch {
            setError('We could not load products. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = () => {
        clearCart();
        logout();
        navigate('/buyer/login');
    };

    const handleAdd = (product) => {
        setNotice(
            addToCart(product)
                ? `${product.name} added to your cart.`
                : `You already have all available ${product.name} units in your cart.`
        );
    };

    const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

    return (
        <main className="app-shell">
            <AppHeader homePath="/shop" label="Stockroom shop">
                <span className="user-badge">Hi, {user?.username}</span>
                <Link className="button button-quiet" to="/cart">
                    Cart <span className="cart-count">{cartCount}</span>
                </Link>
                <button className="button button-quiet" onClick={handleLogout}>Log out</button>
            </AppHeader>

            <section className="dashboard-content shop-content">
                <div className="page-heading">
                    <div>
                        <p className="eyebrow">THE STOCKROOM SHOP</p>
                        <h1>Find your next favorite</h1>
                        <p className="page-subtitle">Browse what’s available and add items to your cart.</p>
                    </div>
                </div>

                {notice && <div className="notice notice-success" role="status">{notice}</div>}
                {error && (
                    <div className="notice notice-error" role="alert">
                        {error}{' '}
                        <button className="text-button" onClick={handleRetry}>
                            Try again
                        </button>
                    </div>
                )}

                {loading ? (
                    <div className="shop-empty">Loading products...</div>
                ) : products.length === 0 ? (
                    <div className="shop-empty">There are no products available right now. Please check back soon.</div>
                ) : (
                    <div className="shop-grid">
                        {products.map((product) => (
                            <article className="shop-card" key={product.id}>
                                <div className="shop-card-top">
                                    <span className="sku-tag">{product.sku}</span>
                                    <span className="quantity-tag">{Number(product.quantity)} available</span>
                                </div>
                                <ProductImage imageUrl={product.image_url} alt={product.name} />
                                <div className="shop-card-body">
                                    <h2>{product.name}</h2>
                                    {product.category && <span className="category-tag">{product.category}</span>}
                                    <p className="shop-description">
                                        {product.description || 'A quality product, ready to order.'}
                                    </p>
                                    {product.expiry_date && (
                                        <p className="shop-expiry">Expiry date: {product.expiry_date}</p>
                                    )}
                                </div>
                                <div className="shop-card-footer">
                                    <strong>{formatCurrency(Number(product.price))}</strong>
                                    <button className="button button-primary" onClick={() => handleAdd(product)}>
                                        Add to cart
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>
            <AssistantChat />
        </main>
    );
}
