import { 
  googleSignIn, getProducts, addProduct, updateProduct, deleteProduct, 
  saveCart, getCart 
} from "./firebase.js";

let firebaseUser = null;
let firebaseIdToken = null;
let cart = [];

async function handleCredentialResponse(response) {
  const id_token = response.credential;
  try {
    const userData = await googleSignIn(id_token);
    firebaseUser = userData;
    firebaseIdToken = userData.idToken;

    document.getElementById("user-email").textContent = userData.email;
    document.getElementById("btn-signout").classList.remove("hidden");
    document.getElementById("g_id_signin").classList.add("hidden");

    const adminSection = document.getElementById("admin-section");
    const adminEmails = ["kavinwork94@gmail.com"];
    if (adminEmails.includes(userData.email)) {
      adminSection.classList.remove("hidden");
    }

    // User cart ID
    const userId = firebaseUser.localId || firebaseUser.email.replace(/[@.]/g,'_');
    const savedCart = await getCart(userId);
    cart = savedCart.items || [];
    renderCart();

    await loadProducts();
  } catch (err) {
    console.error("Login / initialization error:", err);
    alert("Login failed: " + err.message);
  }
}

async function loadProducts() {
  try {
    const data = await getProducts();
    const container = document.getElementById("product-list");
    container.innerHTML = "";

    if (data.documents && Array.isArray(data.documents)) {
      data.documents.forEach(doc => {
        const f = doc.fields;
        const title = f.title?.stringValue || "";
        const desc = f.description?.stringValue || "";
        const price = f.price?.doubleValue || 0;
        const inventory = f.inventory?.doubleValue || 0;
        const docName = doc.name.split("/").pop();

        const card = document.createElement("div");
        card.className = "product-card";
        card.innerHTML = `
          <h4>${title}</h4>
          <p>${desc}</p>
          <strong>₹${price.toFixed(2)}</strong>
          <p>Inventory: ${inventory}</p>
        `;

        if (firebaseUser && ["kavinwork94@gmail.com"].includes(firebaseUser.email)) {
          const btnUpdate = document.createElement("button");
          btnUpdate.textContent = "Update";
          btnUpdate.addEventListener("click", async () => {
            const newTitle = prompt("New title:", title) || title;
            const newDesc = prompt("New description:", desc) || desc;
            const newPrice = parseFloat(prompt("New price:", price)) || price;
            const newInventory = parseInt(prompt("New inventory:", inventory), 10) || inventory;
            try {
              await updateProduct(firebaseIdToken, docName, { title:newTitle, description:newDesc, price:newPrice, inventory:newInventory });
              await loadProducts();
            } catch (err) { alert("Update failed: "+err.message); }
          });

          const btnDelete = document.createElement("button");
          btnDelete.textContent = "Delete";
          btnDelete.style.background = "#e53935";
          btnDelete.addEventListener("click", async () => {
            if(confirm("Delete this product?")) {
              try {
                await deleteProduct(firebaseIdToken, docName);
                await loadProducts();
              } catch(err){ alert("Delete failed: "+err.message); }
            }
          });

          card.appendChild(btnUpdate);
          card.appendChild(btnDelete);
        }

        const btnCart = document.createElement("button");
        btnCart.textContent = "Add to Cart";
        btnCart.style.background = "#ff9800";
        btnCart.addEventListener("click", async () => {
          await addToCart({ docName, title, desc, price, inventory });
        });
        card.appendChild(btnCart);

        container.appendChild(card);
      });
    }
  } catch (err) {
    console.error("loadProducts error:", err);
  }
}

async function addToCart(product) {
  const existing = cart.find(p => p.docName===product.docName);
  if(existing) existing.quantity = (existing.quantity||1)+1;
  else cart.push({...product, quantity:1});
  renderCart();
  const userId = firebaseUser.localId || firebaseUser.email.replace(/[@.]/g,'_');
  await saveCart(firebaseIdToken, userId, cart);
}

async function removeFromCart(docName) {
  cart = cart.filter(item => item.docName!==docName);
  renderCart();
  const userId = firebaseUser.localId || firebaseUser.email.replace(/[@.]/g,'_');
  await saveCart(firebaseIdToken, userId, cart);
}

function renderCart() {
  const container = document.getElementById("cart-list");
  const totalContainer = document.getElementById("cart-total");
  container.innerHTML = "";
  let total = 0;

  cart.forEach(item=>{
    const card = document.createElement("div");
    card.className="product-card";
    card.innerHTML=`<h4>${item.title}</h4><p>${item.desc}</p><strong>₹${item.price.toFixed(2)} x ${item.quantity}</strong>`;

    const btnRemove=document.createElement("button");
    btnRemove.textContent="Remove";
    btnRemove.style.background="#e53935";
    btnRemove.addEventListener("click",()=>removeFromCart(item.docName));
    card.appendChild(btnRemove);

    container.appendChild(card);
    total += item.price*item.quantity;
  });

  totalContainer.textContent = "Total: ₹"+total.toFixed(2);

  if(cart.length>0){
    let checkoutBtn = document.getElementById("checkout-btn");
    if(!checkoutBtn){
      checkoutBtn=document.createElement("button");
      checkoutBtn.id="checkout-btn";
      checkoutBtn.textContent="Checkout";
      checkoutBtn.style.background="#43a047";
      checkoutBtn.addEventListener("click",()=>{
        alert("Order placed! Total: ₹"+total.toFixed(2));
        cart=[];
        renderCart();
      });
      totalContainer.appendChild(checkoutBtn);
    }
  }
}

document.getElementById("btn-add").addEventListener("click", async ()=>{
  if(!firebaseIdToken){ alert("Login as admin"); return; }
  const title=document.getElementById("p-title").value.trim();
  const desc=document.getElementById("p-desc").value.trim();
  const price=parseFloat(document.getElementById("p-price").value);
  const inventory=parseInt(document.getElementById("p-inventory").value,10);
  if(!title||isNaN(price)){ alert("Title & Price required"); return; }
  try{
    await addProduct(firebaseIdToken,{title,description:desc,price,inventory});
    document.getElementById("admin-msg").textContent="Product added!";
    document.getElementById("p-title").value="";
    document.getElementById("p-desc").value="";
    document.getElementById("p-price").value="";
    document.getElementById("p-inventory").value="1";
    await loadProducts();
  }catch(err){ document.getElementById("admin-msg").textContent="Error: "+err.message; }
});

document.getElementById("btn-signout").addEventListener("click", ()=>{
  firebaseUser=null;
  firebaseIdToken=null;
  cart=[];
  document.getElementById("user-email").textContent="";
  document.getElementById("btn-signout").classList.add("hidden");
  document.getElementById("g_id_signin").classList.remove("hidden");
  document.getElementById("admin-section").classList.add("hidden");
  document.getElementById("product-list").innerHTML="";
  document.getElementById("cart-list").innerHTML="";
  document.getElementById("cart-total").textContent="";
  const checkoutBtn=document.getElementById("checkout-btn");
  if(checkoutBtn) checkoutBtn.remove();
});

window.onload=()=>{
  google.accounts.id.initialize({
    client_id:"13517681697-cldn96hgnjh247b8mvpjd3kv610qr5uc.apps.googleusercontent.com",
    callback:handleCredentialResponse
  });
  google.accounts.id.renderButton(document.getElementById("g_id_signin"),{theme:"outline",size:"large"});
};
