(function(){
var PRICES={regular:350,vip:500},KEY="kuf_tickets_v1";
var type="regular",qty=1;
var $=function(i){return document.getElementById(i)};
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function load(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch(e){return mem}}
var mem=[];
function saves(a){mem=a;try{localStorage.setItem(KEY,JSON.stringify(a))}catch(e){}}
function kes(n){return"KES "+n.toLocaleString("en-KE")}
function genCode(t,existing){
  var cs="ABCDEFGHJKLMNPQRSTUVWXYZ23456789",c;
  do{
    var b=new Uint8Array(6);crypto.getRandomValues(b);
    c="KUF-"+(t==="vip"?"V":"R")+"-"+Array.prototype.map.call(b,function(x){return cs[x%cs.length]}).join("");
  }while(existing.some(function(k){return k.code===c}));
  return c;
}
function bars(code){
  var h=0,x=4,out="";
  for(var i=0;i<code.length*3;i++){
    h=(h*31+code.charCodeAt(i%code.length)+i)>>>0;
    var w=1+(h%4);
    if(i%2===0)out+='<rect x="'+x+'" y="0" width="'+w+'" height="44"/>';
    x+=w+1;
  }
  return'<svg class="bar" viewBox="0 0 '+(x+4)+' 44" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">'+out+'</svg>';
}
function days(){
  var d=Math.ceil((new Date(2026,11,15)-new Date())/864e5);
  $("days").textContent=d>0?d+" days to go":d===0?"it’s today!":"event passed";
}
function sync(){
  $("t-regular").className="type"+(type==="regular"?" sel":"");
  $("t-vip").className="type"+(type==="vip"?" sel":"");
  $("qty").textContent=qty;
  $("total").textContent=kes(PRICES[type]*qty);
}
function render(){
  var a=load(),box=$("tickets");
  if(!a.length){box.innerHTML='<div class="empty">No tickets yet. Book one above 👆</div>';return}
  box.innerHTML=a.slice().reverse().map(function(t){
    return'<div class="ticket'+(t.type==="vip"?" vip":"")+'"><div class="top"><span>'+(t.type==="vip"?"VIP ⭐":"REGULAR")+'</span><span>'+kes(t.price)+'</span></div>'+
    '<div class="body"><div><span>Name</span><b>'+esc(t.name)+'</b></div><div><span>Date</span><b>15 Dec 2026 · 9AM–6PM</b></div><div><span>Venue</span><b>KU Hospitality Bldg</b></div></div>'+
    '<div class="foot">'+bars(t.code)+'<div class="code">'+esc(t.code)+'</div><span class="tag'+(t.used?" used":"")+'">'+(t.used?"CHECKED IN":"VALID")+'</span>'+
    '<div class="row"><button class="btn alt" data-copy="'+esc(t.code)+'" type="button">Copy code</button><button class="btn alt" data-del="'+esc(t.code)+'" type="button">Remove</button></div></div></div>';
  }).join("");
}
$("t-regular").onclick=function(){type="regular";sync()};
$("t-vip").onclick=function(){type="vip";sync()};
$("minus").onclick=function(){if(qty>1){qty--;sync()}};
$("plus").onclick=function(){if(qty<10){qty++;sync()}};
$("book").onclick=function(){
  var name=$("name").value.trim(),phone=$("phone").value.replace(/[\s-]/g,""),email=$("email").value.trim();
  var err=$("err");err.textContent="";
  if(name.length<2){err.textContent="Enter your full name.";return}
  if(!/^(\+?254|0)[17]\d{8}$/.test(phone)){err.textContent="Enter a valid Kenyan phone number.";return}
  if(email&&!/^\S+@\S+\.\S+$/.test(email)){err.textContent="That email doesn’t look right.";return}
  var a=load();
  for(var i=0;i<qty;i++){
    a.push({code:genCode(type,a),type:type,price:PRICES[type],name:name,phone:phone,email:email,at:Date.now(),used:false});
  }
  save(a);render();
  err.style.color="#2e7d32";err.textContent="Booked! "+qty+" ticket"+(qty>1?"s":"")+" below ✅";
  setTimeout(function(){err.style.color="";err.textContent=""},4000);
  $("tickets").scrollIntoView({behavior:"smooth",block:"start"});
};
$("tickets").onclick=function(e){
  var c=e.target.getAttribute("data-copy"),d=e.target.getAttribute("data-del");
  if(c){try{navigator.clipboard.writeText(c);e.target.textContent="Copied ✓"}catch(x){e.target.textContent=c}}
  if(d){save(load().filter(function(t){return t.code!==d}));render()}
};
$("verify").onclick=function(){
  var code=$("vcode").value.trim().toUpperCase(),a=load(),r=$("vres");
  var t=a.filter(function(k){return k.code===code})[0];
  if(!t){r.textContent="❌ Not found on this device.";return}
  if(t.used){r.textContent="⚠️ Already checked in: "+t.name;return}
  t.used=true;save(a);render();
  r.textContent="✅ Valid "+t.type.toUpperCase()+" ticket for "+t.name+". Checked in.";
};
days();sync();render();
})();
