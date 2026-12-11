import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://notopicfuture-debug.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

const countryCurrency: Record<string,string> = {
 BD:"BDT", IN:"INR", PK:"PKR", LK:"LKR", NP:"NPR", US:"USD", GB:"GBP", CA:"CAD",
 AU:"AUD", EU:"EUR", DE:"EUR", FR:"EUR", ES:"EUR", IT:"EUR", NL:"EUR", AE:"AED", SA:"SAR", SG:"SGD", MY:"MYR", ID:"IDR", NG:"NGN",
 ZA:"ZAR", BR:"BRL", JP:"JPY", TR:"TRY"
};

async function rates(base: string) {
 const res = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`);
 if (!res.ok) throw new Error("Exchange-rate service unavailable");
 const data = await res.json();
 if (data.result !== "success" || !data.rates) throw new Error("Exchange-rate quote unavailable");
 return data.rates as Record<string,number>;
}

async function validateSslcommerz(valId: string, sandbox: boolean) {
 const storeId = Deno.env.get("SSLCOMMERZ_STORE_ID");
 const storePass = Deno.env.get("SSLCOMMERZ_STORE_PASSWORD");
 if (!storeId || !storePass) throw new Error("SSLCommerz merchant credentials are not configured");
 const base = sandbox ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com";
 const url = new URL(base + "/validator/api/validationserverAPI.php");
 url.searchParams.set("val_id", valId);
 url.searchParams.set("store_id", storeId);
 url.searchParams.set("store_passwd", storePass);
 url.searchParams.set("format", "json");
 const response = await fetch(url);
 if (!response.ok) throw new Error("Could not validate payment with SSLCommerz");
 return await response.json();
}

async function ensureCommissionEntry(tx: any) {
 const {data:purchase,error:purchaseError}=await admin.from("purchases")
  .select("id,content_id,seller_id,amount_gross,platform_fee,seller_net,currency")
  .eq("id",tx.purchase_id).single();
 if(purchaseError||!purchase)throw new Error("Could not load paid purchase for commission ledger");
 const {data:existing,error:existingError}=await admin.from("commission_entries")
  .select("id").eq("purchase_id",purchase.id).limit(1);
 if(existingError)throw existingError;
 if(existing?.length)return;
 const metadata=tx.metadata||{};
 const rate=Number(metadata.commission_rate);
 const sourceType=String(metadata.commission_source_type||"");
 if(!Number.isFinite(rate)||rate<0||rate>100||
    !["book_course_sale","digital_product_sale"].includes(sourceType))
  throw new Error("Commission snapshot is missing or invalid; manual finance review required");
 const {error:insertError}=await admin.from("commission_entries").insert({
  purchase_id:purchase.id,content_id:purchase.content_id,seller_id:purchase.seller_id,
  gross_amount:purchase.amount_gross,commission_amount:purchase.platform_fee,
  seller_amount:purchase.seller_net,commission_rate:rate,currency:purchase.currency,
  source_type:sourceType
 });
 if(insertError)throw insertError;
}

async function callback(req: Request) {
 const form = await req.formData().catch(() => new FormData());
 const valId = String(form.get("val_id") || "");
 const tranId = String(form.get("tran_id") || "");
 const gatewayStatus = String(form.get("status") || "").toUpperCase();
 if (!tranId) return json({ error: "Missing transaction reference" }, 400);
 const { data: tx, error: txError } = await admin.from("payment_transactions")
   .select("id,purchase_id,amount,currency,status,metadata").eq("idempotency_key", tranId).maybeSingle();
 if (txError || !tx) return json({ error: "Transaction not found" }, 404);
 if (!valId && ["FAILED","CANCELLED"].includes(gatewayStatus)) {
   await admin.from("payment_transactions").update({status:"failed",gateway_response:{status:gatewayStatus},updated_at:new Date().toISOString()}).eq("id",tx.id).neq("status","paid");
   await admin.from("purchases").update({status:"failed"}).eq("id",tx.purchase_id).eq("status","pending");
   await admin.rpc("release_digital_product_reservation",{p_purchase_id:tx.purchase_id});
   return json({success:false,status:gatewayStatus});
 }
 if (!valId) return json({ error: "Missing payment validation reference" }, 400);
 if (tx.status === "paid") {
   await ensureCommissionEntry(tx);
   await admin.rpc("commit_digital_product_reservation",{p_purchase_id:tx.purchase_id});
   return json({ success: true, already_processed: true });
 }
 // This deployment is deliberately Sandbox-only. Live mode requires a separate
   // reviewed deployment and separate live merchant credentials.
   const sandbox = true;
 const verified = await validateSslcommerz(valId, sandbox);
 const valid = ["VALID","VALIDATED"].includes(String(verified.status || "").toUpperCase());
 // SSLCommerz returns amount in settlement currency and currency_amount in the
 // originally requested currency. Compare the latter to the buyer's order amount.
 const verifiedAmount = Number(verified.currency_amount ?? verified.amount ?? 0);
 const verifiedCurrency = String(verified.currency_type || verified.currency || "").toUpperCase();
 if (!valid || verified.tran_id !== tranId || !Number.isFinite(verifiedAmount) ||
     Math.abs(verifiedAmount - Number(tx.amount)) > 0.02 ||
     verifiedCurrency !== String(tx.currency).toUpperCase()) {
   await admin.from("payment_transactions").update({ status: "failed", gateway_response: verified }).eq("id", tx.id);
   await admin.from("purchases").update({ status: "failed" }).eq("id", tx.purchase_id).eq("status","pending");
   await admin.rpc("release_digital_product_reservation",{p_purchase_id:tx.purchase_id});
   return json({ error: "Payment validation failed" }, 400);
 }
 const storeAmount=Number(verified.store_amount);
 const sameSettlementCurrency=String(verified.currency_type||verified.currency||"").toUpperCase()===String(tx.currency).toUpperCase();
 const gatewayFee=sameSettlementCurrency&&Number.isFinite(storeAmount)&&storeAmount>=0
  ? Math.max(0,Math.round((Number(tx.amount)-storeAmount+Number.EPSILON)*100)/100) : null;
 const purchaseSnapshot=await admin.from("purchases")
  .select("platform_fee").eq("id",tx.purchase_id).single();
 if(purchaseSnapshot.error||!purchaseSnapshot.data)throw new Error("Could not load commission snapshot");
 const platformCommission=Number(purchaseSnapshot.data.platform_fee||0);
 const gatewayFeeReviewRequired=gatewayFee!==null&&gatewayFee>platformCommission+0.01;
 const nextMetadata={...(tx.metadata||{}),gateway_fee_policy:"platform_share",
  gateway_fee_amount:gatewayFee,gateway_fee_review_required:gatewayFeeReviewRequired,
  platform_net_after_gateway_fee:gatewayFee===null?null:Math.round((platformCommission-gatewayFee+Number.EPSILON)*100)/100};
 const { error: updateTxError } = await admin.from("payment_transactions").update({
   status:"paid", provider_payment_id:String(verified.bank_tran_id || valId),
   gateway_fee:gatewayFee,gateway_response:verified,metadata:nextMetadata,
   updated_at:new Date().toISOString()
 }).eq("id",tx.id).neq("status","paid");
 if (updateTxError) return json({ error:"Could not record verified payment" },500);
 const { error: purchaseError } = await admin.from("purchases").update({
   status:"paid", payment_provider:"sslcommerz", provider_reference:tranId,
   paid_at:new Date().toISOString()
 }).eq("id",tx.purchase_id).eq("status","pending");
 if (purchaseError) return json({ error:"Payment verified; purchase update needs review" },500);
 await ensureCommissionEntry({...tx,metadata:nextMetadata});
 const {error:inventoryError}=await admin.rpc("commit_digital_product_reservation",{p_purchase_id:tx.purchase_id});
 if(inventoryError) return json({error:"Payment verified; inventory confirmation needs review"},500);
 if(gatewayFeeReviewRequired) return json({success:true,message:"Payment verified; gateway fee exceeds the platform commission and needs finance review.",gateway_fee_review_required:true});
 return json({ success:true, message:"Payment verified" });
}

Deno.serve(async (req: Request) => {
 if (req.method === "OPTIONS") return new Response("ok",{headers:cors});
 const url = new URL(req.url);
 if (req.method === "POST" && url.searchParams.get("callback") === "1") {
   try { return await callback(req); } catch (e) { return json({error:e instanceof Error?e.message:"Payment callback failed"},500); }
 }
 if (req.method !== "POST") return json({error:"POST required"},405);
 let reservationId: string | null = null;
 let purchaseId: string | null = null;
 let transactionId: string | null = null;
 try {
   const auth = req.headers.get("Authorization") || "";
   const token = auth.replace(/^Bearer\s+/i,"");
   if (!token) return json({error:"Sign in before checkout"},401);
   const { data: userData, error: userError } = await admin.auth.getUser(token);
   if (userError || !userData.user) return json({error:"Invalid or expired session"},401);
   const body = await req.json();
   const postId = String(body.post_id || "");
   const country = String(body.buyer_country_code || "").toUpperCase();
   const currency = countryCurrency[country];
   if (!postId || !currency) return json({error:"Choose a supported buyer country"},400);
   const {data:countryPolicy,error:countryPolicyError}=await admin.from("country_finance_policies")
     .select("checkout_enabled,checkout_card_enabled,checkout_bank_enabled,checkout_local_enabled")
     .eq("country_code",country).maybeSingle();
   if(countryPolicyError)throw countryPolicyError;
   if(!countryPolicy || !countryPolicy.checkout_enabled) return json({error:"Checkout is not enabled for this buyer country."},400);
   if(country !== "BD") {
     if(countryPolicy.checkout_bank_enabled || countryPolicy.checkout_local_enabled || !countryPolicy.checkout_card_enabled)
       return json({error:"Outside Bangladesh, checkout is restricted to bank cards only."},403);
     return json({error:"Card-only checkout is configured for this country, but an international card processor is not yet activated. No payment has been taken."},503);
   }
   if(!countryPolicy.checkout_card_enabled || !countryPolicy.checkout_bank_enabled || !countryPolicy.checkout_local_enabled)
     return json({error:"Bangladesh checkout is paused unless bank cards, bank/internet banking and local payment methods are enabled."},403);
   const {data:providerConfig,error:providerConfigError}=await admin.from("payment_provider_configs")
     .select("id").eq("provider_code","sslcommerz").eq("country_code","BD")
     .eq("environment","sandbox").eq("enabled",true).maybeSingle();
   if(providerConfigError)throw providerConfigError;
   if(!providerConfig)return json({error:"Bangladesh sandbox checkout is not configured yet."},400);
   const { data: post, error: postError } = await admin.from("content_posts").select("id,user_id,title,content_type,seller_country_code,seller_currency,seller_price_amount,price,inventory_mode,inventory_quantity,is_published").eq("id",postId).single();
   if (postError || !post || post.is_published === false) return json({error:"Content not found or not published"},404);
   if (post.user_id === userData.user.id) return json({error:"You cannot buy your own content"},400);
   const originalAmount = Number(post.seller_price_amount || 0);
   const originalCurrency = String(post.seller_currency || "").toUpperCase();
   if (!(originalAmount > 0) || !/^[A-Z]{3}$/.test(originalCurrency)) return json({error:"This item does not have a valid seller-local paid price"},400);
   const { data: content, error: contentError } = await admin.from("contents").select("id,content_type").eq("legacy_post_id",postId).single();
   if (contentError || !content) return json({error:"This item is not yet available for secure checkout"},409);
   const contentType=String(content.content_type||"").toLowerCase();
   const commissionSettingKey=["book","book_course","course"].includes(contentType)
    ?"commission_book_course"
    :["digital_product","digital_product_video"].includes(contentType)
     ?"commission_digital_product":null;
   const commissionSourceType=commissionSettingKey==="commission_book_course"
    ?"book_course_sale":commissionSettingKey==="commission_digital_product"
     ?"digital_product_sale":null;
   if(!commissionSettingKey||!commissionSourceType)
    return json({error:"Paid checkout is not enabled for this content type. Free videos and Shorts do not use the sales commission system."},409);
   const {data:commissionSetting,error:commissionSettingError}=await admin.from("app_settings")
    .select("value").eq("key",commissionSettingKey).single();
   if(commissionSettingError||!commissionSetting)throw new Error("Platform commission setting is unavailable");
   const commissionRate=Number(commissionSetting.value);
   if(!Number.isFinite(commissionRate)||commissionRate<0||commissionRate>100)
    throw new Error("Platform commission setting is invalid; checkout paused for safety");
   const { data: price, error: priceError } = await admin.from("prices").select("id").eq("legacy_post_id",postId).eq("is_active",true).eq("price_kind","paid").single();
   if (priceError || !price) return json({error:"Seller price record is not active"},409);
   const sourceRates = await rates(originalCurrency);
   const rate = sourceRates[currency];
   if (!rate || !Number.isFinite(rate)) return json({error:"This buyer currency is not available for conversion"},400);
   const buyerAmount = Math.round(originalAmount * rate * 100) / 100;
   if (!(buyerAmount > 0)) return json({error:"Invalid converted amount"},400);
   if (post.content_type === "Digital Product" && post.inventory_mode && post.inventory_mode !== "unlimited") {
     const {data:reserved,error:reserveError}=await admin.rpc("reserve_digital_product",{p_post_id:postId,p_buyer_id:userData.user.id});
     if(reserveError) {
       if(String(reserveError.message||"").includes("OUT_OF_STOCK")) return json({error:"This digital product is sold out."},409);
       throw reserveError;
     }
     reservationId=reserved||null;
   }
   const tranId = "REB" + crypto.randomUUID().replaceAll("-","").slice(0,24);
   const platformFee=Math.round((buyerAmount*commissionRate/100+Number.EPSILON)*100)/100;
   const sellerNet=Math.round((buyerAmount-platformFee+Number.EPSILON)*100)/100;
   if(platformFee<0||sellerNet<0||Math.abs(platformFee+sellerNet-buyerAmount)>0.01)
    throw new Error("Commission calculation failed; checkout paused for safety");
   const { data: purchase, error: purchaseError } = await admin.from("purchases").insert({
     content_id:content.id,buyer_id:userData.user.id,seller_id:post.user_id,price_id:price.id,
     amount_gross:buyerAmount,currency:currency,platform_fee:platformFee,seller_net:sellerNet,status:"pending",
     seller_original_amount:originalAmount,seller_original_currency:originalCurrency,
     seller_country_code:post.seller_country_code,buyer_country_code:country,
     buyer_display_amount:buyerAmount,buyer_display_currency:currency,exchange_rate:rate,payment_provider:"sslcommerz"
   }).select("id").single();
   if (purchaseError || !purchase) {
     if(reservationId) await admin.rpc("release_digital_product_reservation",{p_reservation_id:reservationId});
     throw new Error("Could not create purchase record");
   }
   purchaseId=purchase.id;
   if(reservationId) {
     const {data:linked,error:linkError}=await admin.rpc("link_digital_product_reservation",{p_reservation_id:reservationId,p_purchase_id:purchase.id});
     if(linkError||!linked) {
       await admin.rpc("release_digital_product_reservation",{p_reservation_id:reservationId});
       throw new Error("Could not link the product reservation to the purchase");
     }
   }
   const { data: tx, error: txError } = await admin.from("payment_transactions").insert({
     purchase_id:purchase.id,buyer_id:userData.user.id,seller_id:post.user_id,provider:"sslcommerz",
     idempotency_key:tranId,amount:buyerAmount,currency:currency,status:"pending",
     buyer_country_code:country,buyer_currency:currency,payment_method:"hosted_checkout",
     metadata:{post_id:postId,seller_original_amount:originalAmount,seller_original_currency:originalCurrency,exchange_rate:rate,
      commission_rate:commissionRate,commission_source_type:commissionSourceType,
      platform_fee:platformFee,seller_net:sellerNet,gateway_fee_policy:"platform_share"}
   }).select("id").single();
   if (txError || !tx) {
     if(reservationId) await admin.rpc("release_digital_product_reservation",{p_reservation_id:reservationId});
     await admin.from("purchases").update({status:"failed"}).eq("id",purchase.id).eq("status","pending");
     throw new Error("Could not create payment transaction");
   }
   transactionId=tx.id;
   const storeId = Deno.env.get("SSLCOMMERZ_STORE_ID");
   const storePass = Deno.env.get("SSLCOMMERZ_STORE_PASSWORD");
   if (!storeId || !storePass) {
     if(reservationId) await admin.rpc("release_digital_product_reservation",{p_reservation_id:reservationId});
     await admin.from("purchases").update({status:"failed"}).eq("id",purchase.id).eq("status","pending");
     await admin.from("payment_transactions").update({status:"failed"}).eq("id",tx.id).eq("status","pending");
     return json({error:"Checkout is prepared but payment gateway is not connected. Add SSLCommerz merchant credentials in Supabase Edge Function secrets.",purchase_id:purchase.id,transaction_id:tx.id,display_amount:buyerAmount,currency},503);
   }
   // This deployment is deliberately Sandbox-only. Live mode requires a separate
   // reviewed deployment and separate live merchant credentials.
   const sandbox = true;
   const gatewayBase = sandbox ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com";
   const callbackUrl = supabaseUrl + "/functions/v1/payment-checkout?callback=1";
   const form = new URLSearchParams({
     store_id:storeId,store_passwd:storePass,total_amount:buyerAmount.toFixed(2),currency,
     tran_id:tranId,success_url:callbackUrl,fail_url:callbackUrl,cancel_url:callbackUrl,ipn_url:callbackUrl,
     product_name:String(post.title).slice(0,150),product_category:String(post.content_type || "Digital content").slice(0,50),
     product_profile:"general",cus_name:String(userData.user.user_metadata?.full_name || userData.user.email || "Customer").slice(0,50),
     cus_email:userData.user.email || "customer@example.com",cus_add1:"Not provided",cus_city:"Not provided",cus_country:country,
     shipping_method:"NO",value_a:purchase.id,value_b:tx.id
   });
   const gatewayResponse = await fetch(gatewayBase+"/gwprocess/v4/api.php",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:form});
   const gateway = await gatewayResponse.json();
   if (!gatewayResponse.ok || gateway.status !== "SUCCESS" || !gateway.GatewayPageURL) throw new Error(gateway.failedreason || "Gateway did not create a checkout session");
   await admin.from("payment_transactions").update({provider_checkout_url:gateway.GatewayPageURL,metadata:{post_id:postId,exchange_rate:rate,seller_original_amount:originalAmount,seller_original_currency:originalCurrency,session_key:gateway.sessionkey,
     commission_rate:commissionRate,commission_source_type:commissionSourceType,platform_fee:platformFee,seller_net:sellerNet,
     gateway_fee_policy:"platform_share"}}).eq("id",tx.id);
   return json({checkout_url:gateway.GatewayPageURL,purchase_id:purchase.id,display_amount:buyerAmount,currency,rate,seller_original_amount:originalAmount,seller_original_currency:originalCurrency});
 } catch(e) {
   if(reservationId) await admin.rpc("release_digital_product_reservation",{p_reservation_id:reservationId});
   if(purchaseId) await admin.from("purchases").update({status:"failed"}).eq("id",purchaseId).eq("status","pending");
   if(transactionId) await admin.from("payment_transactions").update({status:"failed"}).eq("id",transactionId).eq("status","pending");
   return json({error:e instanceof Error?e.message:"Checkout could not be started"},500);
 }
});