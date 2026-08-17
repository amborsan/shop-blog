# React Client SDK

This folder contains a small API client layer for your Vite React practice app.

## Use In Vite App

1. Copy `react-client-sdk/src` into your Vite app (for example: `src/api`).
2. Import needed modules from `src/api/index.js`.

## Example

```javascript
import { productsApi, cartApi } from './api';

const products = await productsApi.list({ page: 1, limit: 12 });

await cartApi.add(1, 2);
const cart = await cartApi.get();

await productsApi.create({
	name: 'Practice Keyboard',
	price: 59.99,
	category: 'tech',
	description: 'Created from my React form',
});
```

## Modules

- `healthApi`
- `productsApi`
- `postsApi`
- `cartApi`
- `usersApi`

## Notes

- Base URL defaults to `http://localhost:3000/api`.
- Every function returns parsed JSON.
- Errors throw with `error.message`, `error.status`, and `error.payload`.
- Products, posts, categories, and users come from your MySQL database.
- The simple cart is kept in server memory for practice.
