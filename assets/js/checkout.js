const paymentClient=window.rebSupabase;
const buyButton=document.getElementById("buyNowButton"),countrySelect=document.getElementById("buyerCountrySelect"),checkoutStatus=document.getElementById("checkoutStatus");
let checkoutItem=null;
window.addEventListener("reb:item-opened",event=>{
 checkoutItem=event.detail||{};
 const paid=String(checkoutItem.price||"").toLowerCase().startsWith("paid") || Number(checkoutItem.seller_price_amount||0)>0;
 buyButton.hidden=!paid||!!checkoutItem.hasPaidAccess;
 countrySelect.hidden=!paid||!!checkoutItem.hasPaidAccess;
 checkoutStatus.textContent="";
});
countrySelect?.addEventListener("change",()=>{
 const country=String(countrySelect.value||"").toUpperCase();
 checkoutStatus.textContent=country==="BD"
  ?"Bangladesh checkout: bank/internet banking and supported local payment methods are available through the configured sandbox gateway."
  :"Outside Bangladesh: bank cards only. The international card processor is not active yet, so no payment can be taken.";
});
buyButton.addEventListener("click",async()=>{
 if(!checkoutItem?.postId){checkoutStatus.textContent="This listing is not yet linked to secure checkout.";return;}
 buyButton.disabled=true;checkoutStatus.textContent="Preparing secure checkout…";
 try{
  const {data:{session}}=await paymentClient.auth.getSession();
  if(!session){document.getElementById("authOpenButton")?.click();checkoutStatus.textContent="Please sign in before buying.";return;}
  const {data,error}=await paymentClient.functions.invoke("payment-checkout",{body:{post_id:checkoutItem.postId,buyer_country_code:countrySelect.value}});
  if(error)throw error;
  if(!data?.checkout_url)throw new Error(data?.error||"Payment gateway is not connected yet.");
  checkoutStatus.textContent="Opening secure payment page…";
  location.href=data.checkout_url;
 }catch(e){checkoutStatus.textContent=e.message||"Could not start checkout.";}
 finally{buyButton.disabled=false;}
});
