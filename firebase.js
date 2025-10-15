export const FIREBASE_API_KEY = "AIzaSyBp35ryCYF01yK3J8CBPjAWHX5j1rORvmo";
export const FIREBASE_PROJECT_ID = "onlineshopping-386c6";

const AUTH_URL = "https://identitytoolkit.googleapis.com/v1";
const FIRESTORE_URL = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

/** Sign in with Google ID token */
export async function googleSignIn(idToken) {
  const resp = await fetch(`${AUTH_URL}/accounts:signInWithIdp?key=${FIREBASE_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      postBody: `id_token=${idToken}&providerId=google.com`,
      requestUri: window.location.origin,
      returnIdpCredential: true,
      returnSecureToken: true
    }),
  });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data.error?.message || "Firebase signInWithIdp failed");
  return data;
}

/** Products CRUD */
export async function getProducts() {
  const resp = await fetch(`${FIRESTORE_URL}/products`);
  const data = await resp.json();
  if (!resp.ok) throw new Error(data.error?.message || "getProducts failed");
  return data;
}

export async function addProduct(idToken, productObj) {
  function wrap(val) {
    if (typeof val === "string") return { stringValue: val };
    if (typeof val === "number") return { doubleValue: val };
    return { stringValue: String(val) };
  }
  const body = { fields: {
    title: wrap(productObj.title),
    description: wrap(productObj.description),
    price: wrap(productObj.price),
    inventory: wrap(productObj.inventory || 0)
  }};
  const url = `${FIRESTORE_URL}/products?access_token=${idToken}`;
  const resp = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data.error?.message || "addProduct failed");
  return data;
}

export async function updateProduct(idToken, docName, productObj) {
  function wrap(val) {
    if (typeof val === "string") return { stringValue: val };
    if (typeof val === "number") return { doubleValue: val };
    return { stringValue: String(val) };
  }
  const body = { fields: {
    title: wrap(productObj.title),
    description: wrap(productObj.description),
    price: wrap(productObj.price),
    inventory: wrap(productObj.inventory)
  }};
  const url = `${FIRESTORE_URL}/products/${docName}?updateMask.fieldPaths=title&updateMask.fieldPaths=description&updateMask.fieldPaths=price&updateMask.fieldPaths=inventory&access_token=${idToken}`;
  const resp = await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data.error?.message || "updateProduct failed");
  return data;
}

export async function deleteProduct(idToken, docName) {
  const url = `${FIRESTORE_URL}/products/${docName}?access_token=${idToken}`;
  const resp = await fetch(url, { method: "DELETE" });
  if (!resp.ok) {
    const data = await resp.json();
    throw new Error(data.error?.message || "deleteProduct failed");
  }
  return true;
}

/** Cart functions */
export async function saveCart(idToken, userId, cartItems) {
  const body = { fields: {
    items: { 
      arrayValue: { values: cartItems.map(item => ({
        mapValue: { fields: {
          docName: { stringValue: item.docName },
          title: { stringValue: item.title },
          price: { doubleValue: item.price },
          quantity: { integerValue: item.quantity }
        }}
      })) }
    }
  }};
  const url = `${FIRESTORE_URL}/carts/${userId}?access_token=${idToken}`;
  const resp = await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data.error?.message || "saveCart failed");
  return data;
}

export async function getCart(userId) {
  const resp = await fetch(`${FIRESTORE_URL}/carts/${userId}`);
  const data = await resp.json();
  if (!resp.ok) return { items: [] };
  const items = data.fields.items?.arrayValue?.values?.map(v => ({
    docName: v.mapValue.fields.docName.stringValue,
    title: v.mapValue.fields.title.stringValue,
    price: v.mapValue.fields.price.doubleValue,
    quantity: parseInt(v.mapValue.fields.quantity.integerValue, 10)
  })) || [];
  return { items };
}
