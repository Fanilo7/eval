// api/frontStock.js
// Front-office stock reduction by category: reduces every product in a category
// by a given quantity, clamping each product's stock to 0 if it would go negative.
import { getCategories } from './categories'
import { getProducts } from './products'
import { getStockAvailable, updateStockAvailable } from './stock'
import { initXmlClient, getXmlClient, normalizeApiUrl } from './xmlClient'
import { getWebserviceEnv } from '../config/runtimeEnv'

/**
 * Ensures the XML client is ready even when no admin session is active.
 * Called at the top of every public API function in this module.
 */
function ensureXmlClient() {
  try {
    getXmlClient()
  } catch {
    const { apiBaseUrl, apiKey } = getWebserviceEnv()
    initXmlClient({ apiUrl: normalizeApiUrl(apiBaseUrl), apiKey })
  }
}

/**
 * Fetch all categories (id + name) for the dropdown.
 */
export async function fetchCategoriesForFront() {
  ensureXmlClient()
  const cats = await getCategories()
  return cats
    .filter((c) => c.name && c.name.trim() !== '')
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

/**
 * Reduce stock for every product in a category by `qty`.
 * Clamps to 0 if a product would go negative.
 *
 * Returns a report object:
 *  {
 *    categoryId, categoryName, requestedQty,
 *    productCount,          // total products found in category
 *    theoreticalTotal,      // requestedQty × productCount
 *    actualTotal,           // sum of quantities actually deducted
 *    lines: [               // one entry per product
 *      { productId, productName, stockBefore, deducted, stockAfter }
 *    ]
 *  }
 */
export async function reduceStockByCategory({ categoryId, categoryName, qty }) {
  ensureXmlClient()
  if (!categoryId || !qty || qty <= 0) {
    throw new Error('Catégorie et quantité valides requises.')
  }

  const { items: products } = await getProducts({
    filters: { categoryId },
    page: null,
    pageSize: 9999,
  })

  const productCount = products.length
  const theoreticalTotal = qty * productCount

  const lines = []
  let actualTotal = 0

  for (const product of products) {
    let stockNode = null
    try {
      stockNode = await getStockAvailable(product.id, 0)
    } catch {
      // product has no stock_available entry — skip silently
    }

    if (!stockNode) {
      lines.push({
        productId: product.id,
        productName: product.name,
        stockBefore: 0,
        deducted: 0,
        stockAfter: 0,
        skipped: true,
      })
      continue
    }

    const before = Number(stockNode.quantity) || 0
    const deducted = Math.min(before, qty)  // can't deduct more than available
    const after = Math.max(0, before - qty)

    await updateStockAvailable(stockNode, after)

    actualTotal += deducted
    lines.push({
      productId: product.id,
      productName: product.name,
      stockBefore: before,
      deducted,
      stockAfter: after,
      skipped: false,
    })
  }

  return {
    categoryId,
    categoryName,
    requestedQty: qty,
    productCount,
    theoreticalTotal,
    actualTotal,
    lines,
  }
}
