const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

export const api = {
  getProducts: () => fetch(`${BASE_URL}/products`).then(res => res.json()),

  addProduct: (data) =>
    fetch(`${BASE_URL}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }).then(res => res.json()),

  updateProduct: (id, data) =>
    fetch(`${BASE_URL}/products/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }).then(res => res.json()),

  deleteProduct: (id) =>
    fetch(`${BASE_URL}/products/${id}`, { method: 'DELETE' }).then(res => res.json()),

  createOrder: (data) =>
    fetch(`${BASE_URL}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }).then(res => res.json()),

  getReport: () => fetch(`${BASE_URL}/report`).then(res => res.json())
};