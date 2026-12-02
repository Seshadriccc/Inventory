// src/pages/ProductForm.jsx
import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';
import { getApiErrorMessage } from '../api/errors';
import AppHeader from '../components/AppHeader';
import ProductImage from '../components/ProductImage';

const maximumImageSize = 2 * 1024 * 1024;
const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const productCategories = ['Grocery', 'Dairy', 'Beverage', 'Bakery', 'Household', 'Electronics'];

export default function ProductForm() {
    const { id } = useParams(); // If editing, ID will be present
    const navigate = useNavigate();
    const [product, setProduct] = useState({
        name: '', sku: '', category: '', quantity: '', price: '', contract_name: '',
        contract_number: '', expiry_date: '', description: ''
    });
    const [loading, setLoading] = useState(Boolean(id));
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [imageFile, setImageFile] = useState(null);
    const [clearImage, setClearImage] = useState(false);
    const [categorySuggestionsOpen, setCategorySuggestionsOpen] = useState(false);

    useEffect(() => {
        if (!id) {
            return;
        }

        let active = true;
        api.get(`products/${id}/`)
            .then((response) => {
                if (active) {
                    setProduct(response.data);
                }
            })
            .catch((requestError) => {
                if (active) {
                    setError(getApiErrorMessage(requestError, 'This product could not be loaded.'));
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
    }, [id]);

    const handleChange = (e) => {
        setProduct({ ...product, [e.target.name]: e.target.value });
    };

    const matchingCategories = productCategories.filter((category) =>
        category.toLowerCase().includes((product.category || '').trim().toLowerCase())
    );

    const handleImageChange = (event) => {
        const file = event.target.files[0] || null;
        if (file && !allowedImageTypes.includes(file.type)) {
            setError('Choose a JPEG, PNG, or WebP image.');
            event.target.value = '';
            return;
        }
        if (file && file.size > maximumImageSize) {
            setError('Images must be 2 MB or smaller.');
            event.target.value = '';
            return;
        }

        setError('');
        setImageFile(file);
        setClearImage(false);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        const payload = new FormData();
        Object.entries(product).forEach(([name, value]) => {
            if (!['image_url', 'image_content_type', 'discount_suggestion', 'created_at', 'updated_at', 'id'].includes(name)) {
                payload.append(name, value ?? '');
            }
        });
        payload.append('clear_image', String(clearImage));
        if (imageFile) {
            payload.append('image_upload', imageFile);
        }

        try {
            if (id) {
                await api.put(`products/${id}/`, payload);
            } else {
                await api.post('products/', payload);
            }
            navigate('/dashboard');
        } catch (requestError) {
            setError(getApiErrorMessage(requestError, 'The product could not be saved. Please try again.'));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <main className="app-shell">
            <AppHeader homePath="/dashboard" label="Stockroom home">
                <Link className="button button-quiet" to="/dashboard">Back to inventory</Link>
            </AppHeader>
            <section className="product-form-page">
                <div className="page-heading">
                    <div>
                        <p className="eyebrow">{id ? 'PRODUCT DETAILS' : 'INVENTORY'}</p>
                        <h1>{id ? 'Edit product' : 'Add a product'}</h1>
                        <p className="page-subtitle">Keep the important details up to date.</p>
                    </div>
                </div>
                <section className="product-form-panel">
                    {loading ? (
                        <p className="form-intro">Loading product details...</p>
                    ) : (
                        <>
                            {error && <div className="notice notice-error" role="alert">{error}</div>}
                            <form className="form-stack" encType="multipart/form-data" onSubmit={handleSubmit}>
                                <div className="form-grid">
                                    <div className="field field-span">
                                        <span>Product image <span className="field-optional">Optional · max 2 MB</span></span>
                                        <ProductImage
                                            imageUrl={clearImage ? null : product.image_url}
                                            imageFile={imageFile}
                                            alt={product.name || 'Product preview'}
                                            variant="product-image-form"
                                        />
                                        <input
                                            className="input-control"
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            onChange={handleImageChange}
                                        />
                                        {product.image_url && !clearImage && !imageFile && (
                                            <button
                                                className="text-button text-danger"
                                                type="button"
                                                onClick={() => setClearImage(true)}
                                            >
                                                Remove current image
                                            </button>
                                        )}
                                    </div>
                                    <label className="field field-span">
                                        <span>Product name</span>
                                        <input className="input-control" name="name" value={product.name} onChange={handleChange} placeholder="e.g. Cotton tote bag" required />
                                    </label>
                                    <label className="field">
                                        <span>SKU</span>
                                        <input className="input-control" name="sku" value={product.sku} onChange={handleChange} placeholder="e.g. TOTE-001" required />
                                    </label>
                                    <label className="field">
                                        <span>Category <span className="field-optional">Optional · type or choose a suggestion</span></span>
                                        <div className="category-autocomplete">
                                            <input
                                                className="input-control"
                                                name="category"
                                                value={product.category || ''}
                                                onChange={(event) => {
                                                    handleChange(event);
                                                    setCategorySuggestionsOpen(true);
                                                }}
                                                onFocus={() => setCategorySuggestionsOpen(true)}
                                                onBlur={(event) => {
                                                    if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) {
                                                        setCategorySuggestionsOpen(false);
                                                    }
                                                }}
                                                onKeyDown={(event) => {
                                                    if (event.key === 'Escape') {
                                                        setCategorySuggestionsOpen(false);
                                                    }
                                                }}
                                                placeholder="e.g. Dairy, Grocery, Household"
                                                aria-autocomplete="list"
                                                aria-expanded={categorySuggestionsOpen && matchingCategories.length > 0}
                                                aria-controls="product-category-suggestions"
                                                maxLength="100"
                                            />
                                            {categorySuggestionsOpen && matchingCategories.length > 0 && (
                                                <div
                                                    className="category-suggestions"
                                                    id="product-category-suggestions"
                                                    role="listbox"
                                                >
                                                    {matchingCategories.map((category) => (
                                                        <button
                                                            className="category-suggestion"
                                                            key={category}
                                                            type="button"
                                                            role="option"
                                                            aria-selected={product.category === category}
                                                            onMouseDown={(event) => event.preventDefault()}
                                                            onClick={() => {
                                                                setProduct((current) => ({ ...current, category }));
                                                                setCategorySuggestionsOpen(false);
                                                            }}
                                                        >
                                                            {category}
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </label>
                                    <label className="field">
                                        <span>Quantity</span>
                                        <input className="input-control" name="quantity" type="number" min="0" step="1" value={product.quantity} onChange={handleChange} placeholder="0" required />
                                    </label>
                                    <label className="field">
                                        <span>Unit price (₹)</span>
                                        <input className="input-control" name="price" type="number" min="0" step="0.01" value={product.price} onChange={handleChange} placeholder="0.00" required />
                                    </label>
                                    <label className="field">
                                        <span>Contract name <span className="field-optional">Optional</span></span>
                                        <input className="input-control" name="contract_name" value={product.contract_name || ''} onChange={handleChange} placeholder="e.g. Annual supply agreement" />
                                    </label>
                                    <label className="field">
                                        <span>Contract number <span className="field-optional">Optional</span></span>
                                        <input className="input-control" name="contract_number" value={product.contract_number || ''} onChange={handleChange} placeholder="e.g. CN-2026-001" />
                                    </label>
                                    <label className="field">
                                        <span>Expiry date <span className="field-optional">Optional</span></span>
                                        <input className="input-control" name="expiry_date" type="date" value={product.expiry_date || ''} onChange={handleChange} />
                                    </label>
                                    <label className="field field-span">
                                        <span>Description <span className="field-optional">Optional</span></span>
                                        <textarea className="input-control textarea-control" name="description" value={product.description} onChange={handleChange} placeholder="Add any useful product details..." rows="4" />
                                    </label>
                                </div>
                                <div className="form-actions">
                                    <Link className="button button-quiet" to="/dashboard">Cancel</Link>
                                    <button className="button button-primary" type="submit" disabled={submitting}>
                                        {submitting ? 'Saving...' : 'Save product'}
                                    </button>
                                </div>
                            </form>
                        </>
                    )}
                </section>
            </section>
        </main>
    );
}