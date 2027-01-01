(() => {
'use strict';
const page = document.body.dataset.page;
const params = new URLSearchParams(location.search);
const $ = selector => document.querySelector(selector);
const main = $('main');
const info = WIL_COMPANY_INFO;
const icon = (name,style='solid') => `<i aria-hidden="true" class="fa-${style} fa-${name}"></i>`;
const arrow = icon('arrow-right');
const price = value => value.toLocaleString('vi-VN')+' ₫';
const url = t => 'tour-detail.html?id='+t.id;
const services = {
  hotels:['Khách sạn','hotel','standard-hotels.html'],
  flight:['Vé máy bay','plane','airline-tickets.html'],
  'car-rental':['Thuê xe','car','lien-he.html'],
  visa:['Visa & hộ chiếu','passport','visa-passport.html']
};
const serviceLinks = Object.entries(services).map(([k,[n,i]]) => `<a href="${k}.html">${icon(i)} ${n}</a>`).join('');
const phones = info.hotlines.map(n=>`<a href="tel:${n.replaceAll(' ','')}">${n}</a>`);
const mail = `<a href="mailto:${info.email}">${info.email}</a>`;
const logo = '<a href="index.html"><img class="logo" src="images/logo.png" alt="WILTravel"></a>';
const tool = (href,title,i,id='')=>`<a href="${href}.html" class="tool" aria-label="${title}" title="${title}">${icon(i)}${id?`<b id="${id}"></b>`:''}</a>`;
const nav = (key,title) => `<a href="${key}.html" ${key===page?'aria-current="page"':''}>${title}</a>`;
$('header').innerHTML=`<div class="wrap head">${logo}
  <nav id="menu">${nav('index','Trang chủ')}${nav('tours','Tour du lịch')}
  <details><summary>Dịch vụ ${icon('chevron-down')}</summary><div>${serviceLinks}</div></details>
  ${nav('blog','Cẩm nang')}${nav('about','Giới thiệu')}${nav('contact','Liên hệ')}
  <div class="mobile-account">${getCurrentUser()?nav('profile','Tài khoản'):nav('login','Đăng nhập')+nav('register','Đăng ký')}</div></nav>
  <div class="tools">${tool('wishlist','Tour yêu thích','heart','saved')}${tool('cart','Giỏ tour','bag-shopping','basket')}
  ${tool(getCurrentUser()?'profile':'login','Tài khoản','circle-user')}
  <a class="btn call" href="tel:0905025737">${icon('phone')} ${info.hotlines[0]}</a>
  <button class="tool" id="toggle" aria-label="Menu" aria-expanded="false" aria-controls="menu">${icon('bars')}</button></div></div>`;
function counts(){
  $('#saved').textContent=getWishlist().filter(id=>tours.some(t=>t.id===id)).length||'';
  $('#basket').textContent=getCart().filter(c=>tours.some(t=>t.id===c.tourId)).reduce((a,c)=>a+Number(c.quantity),0)||'';
}
counts();
document.addEventListener('wil:state',counts);
$('#toggle').onclick=()=>$('#toggle').setAttribute('aria-expanded',$('#menu').classList.toggle('open'));
function closeNav(){
  $('#menu details').open=false;
  $('#menu').classList.remove('open');
  $('#toggle').setAttribute('aria-expanded','false');
}
document.addEventListener('click',e=>{if(!e.target.closest('header')) closeNav()});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape') closeNav();
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();
    if($('#q')) $('#q').focus(); else location.href='tours.html';
  }
});
$('footer').innerHTML=`<div class="wrap base"><div><strong>${info.name}</strong><p>${info.address}</p>${phones.join(' · ')}<br>${mail}</div>
<div><strong>Dịch vụ</strong>${serviceLinks}</div><div><strong>Hỗ trợ</strong>${nav('faq','Câu hỏi thường gặp')}${nav('deals','Tour khuyến mãi')}<a href="contact.html#lookup">Tra cứu yêu cầu</a><a href="${info.source}">wil-travel.com ↗</a></div></div>`;
const banner = (title,sub,img='hero3')=>`<div class="banner" style="background-image:url(images/${img}.jpg)"><div class="wrap"><h1>${title}</h1>${sub}</div></div>`;
function searchForm(){
  return `<form class="search" action="tours.html">
    <label>${icon('location-dot')}<span>Điểm đến<input id="q" type="search" name="search" placeholder="Bạn muốn đi đâu?" aria-label="Điểm đến hoặc mã tour"></span></label>
    <label>${icon('calendar-days','regular')}<span>Thời lượng<select name="days"><option value="">Tất cả thời lượng</option><option value="1">1 đến 2 ngày</option><option value="3">3 đến 4 ngày</option><option value="5">Từ 5 ngày</option></select></span></label>
    <label>${icon('wallet')}<span>Ngân sách tham khảo<select name="maxPrice"><option value="">Tất cả mức giá</option>${[2,5,10,20].map(n=>`<option value="${n*1e6}">Đến ${n} triệu</option>`).join('')}</select></span></label>
    <button class="btn">${icon('magnifying-glass')} Tìm tour</button></form>`;
}
const heart=t=>`<button class="save" type="button" data-save="${t.id}" aria-label="Lưu tour ${t.name}" aria-pressed="${isInWishlist(t.id)}" title="Lưu hoặc bỏ lưu tour">${icon('heart',isInWishlist(t.id)?'solid':'regular')}</button>`;
function card(t){
  return `<article><a href="${url(t)}"><img loading="lazy" src="${t.image}" alt=""><div class="copy">
    <small>${icon('clock','regular')} ${t.duration} <span>${t.code}</span></small>
    <h3>${t.name}</h3><div class="rate"><div>Giá tham khảo<strong>${price(t.price)}</strong></div>${arrow}</div></div></a>${heart(t)}</article>`;
}
const grid=list=>`<div class="grid">${list.map(card).join('')}</div>`;
const empty=title=>`<div class="empty"><h3>${title}</h3><a href="tours.html" class="link">Xem tất cả tour ${arrow}</a></div>`;
main.addEventListener('click',e=>{
  const b=e.target.closest('[data-save]');
  if(!b)return;
  const added=toggleWishlist(Number(b.dataset.save));
  b.setAttribute('aria-pressed',added);
  b.innerHTML=icon('heart',added?'solid':'regular');
  if(page==='wishlist') saved();
});
const tiers=['Standard','Superior','Deluxe','Luxury'];
function planning(){
  return `<section class="wrap section columns planning">
    <div>
      <h2>So sánh hành trình</h2>
      <div class="choices">${['Miền Tây','Biển đảo','Quốc tế','Trong nước'].map(c=>`<button aria-pressed="false" type="button">${c}</button>`).join('')}</div>
      <div id="comparison" aria-live="polite"></div>
      <p>Giá tham khảo cho một khách. Liên hệ để xác nhận lịch và giá.</p>
      <a class="link" id="see-category">Xem thêm tour ${arrow}</a>
    </div>
    <div>
      <h2>Khách sạn theo phân khúc</h2>
      ${tiers.map(tier=>`<a class="planning-link" href="hotels.html?tier=${tier}">${tier} ${arrow}</a>`).join('')}
      <h2>Chuẩn bị trước chuyến đi</h2>
      <a class="planning-link" href="blog.html">Cẩm nang điểm đến ${arrow}</a>
      <a class="planning-link" href="visa.html">Visa và hộ chiếu ${arrow}</a>
      <a class="planning-link" href="faq.html">Câu hỏi thường gặp ${arrow}</a>
    </div>
  </section>`;
}
function compareTours(){
  const buttons=document.querySelectorAll('.choices button');
  function show(active){
    buttons.forEach(b=>b.setAttribute('aria-pressed',b===active));
    const category=active.textContent;
    const list=tours.filter(t=>t.category.includes(category)).sort((a,b)=>a.price-b.price);
    $('#comparison').innerHTML=list.slice(0,5).map(t=>`<a class="planning-link" href="${url(t)}">
      <span>${t.name}<small>${t.duration}</small></span><strong>${price(t.price)}</strong></a>`).join('');
    $('#see-category').href='tours.html?sort=asc&category='+encodeURIComponent(category);
  }
  buttons.forEach(b=>b.onclick=()=>show(b));
  show(buttons[0]);
}
function catalog(home){
  const slides=[['Vịnh Hạ Long','login-bg4',1014],['Phú Quốc','phuquoc',1012],['Nhật Bản','hero6',1004],['Cố đô Huế','hero3',1016]];
  main.innerHTML=`${home?`<section class="hero"><div class="wrap scene">
    <div class="eyebrow">${icon('location-dot')} <span>Việt Nam</span></div>
    <h1 aria-live="polite"></h1><a class="go">Khám phá hành trình ${arrow}</a>
    <div class="slides"><button aria-label="Điểm đến trước">${icon('chevron-left')}</button><span></span><button aria-label="Điểm đến sau">${icon('chevron-right')}</button></div>
    </div></section>`:banner('Tour du lịch','Trong nước và quốc tế','hero8')}
    <div class="wrap finder">${searchForm()}</div>
    <section class="wrap section"><div class="row"><h2>${home?'Hành trình nổi bật':'Danh sách tour'}</h2>${home?`<a class="link" href="tours.html">Xem tất cả ${arrow}</a>`:'<select id="sort" aria-label="Sắp xếp"><option value="">Đề xuất</option><option value="asc">Giá tăng dần</option><option value="desc">Giá giảm dần</option><option value="days">Ngắn ngày trước</option></select>'}</div>
    <div class="tabs">${['Tất cả','Trong nước','Quốc tế','Biển đảo','Miền Tây'].map(n=>`<button>${n}</button>`).join('')}</div>
    <div id="results" aria-live="polite"></div></section>
    <section class="band"><div class="wrap"><h2>Dịch vụ du lịch</h2><div class="services">${serviceLinks}</div></div></section>${home?planning():""}`;
  if(home){
    compareTours();
    let i=0;
    function show(delta){
      i=(i+delta+slides.length)%slides.length;
      const [name,img,id]=slides[i];
      $('.hero').style.backgroundImage=`url(images/${img}.jpg)`;
      $('h1').textContent=name;
      $('.eyebrow span').textContent=i===2?'Đông Á':'Việt Nam';
      $('.go').href='tour-detail.html?id='+id;
      $('.slides span').textContent=`0${i+1} / 04`;
    }
    show(0);
    $('.slides button').onclick=()=>show(-1);
    $('.slides button:last-child').onclick=()=>show(1);
  }
  const form=$('.search');
  const tabs=Array.from(document.querySelectorAll('.tabs button'));
  let category=params.get('category')||'Tất cả';
  if(!tabs.some(b=>b.textContent===category))category='Tất cả';
  const sort=$('#sort');
  if(!home){
    for(const field of ['search','maxPrice','days'])form.elements[field].value=params.get(field)||'';
    sort.value=params.get('sort')||'';
    form.onsubmit=e=>{e.preventDefault();render()};
    form.onchange=sort.onchange=render;
    $('#q').oninput=render;
  }
  tabs.forEach(b=>b.onclick=()=>{category=b.textContent;render()});
  function render(){
    tabs.forEach(b=>b.setAttribute('aria-pressed',category===b.textContent));
    const {search,days,maxPrice}=Object.fromEntries(new FormData(form));
    let list=tours.filter(t=>(category==='Tất cả'||t.category.includes(category)) &&
      (home||((!search||matchesTour(t,search))&&(!maxPrice||t.price<=Number(maxPrice))&&
      (!days||(t.days>=Number(days)&&(days==='5'||t.days<=Number(days)+1))))));
    if(home)list=list.slice(0,6);
    else{
      if(sort.value==='days')list.sort((a,b)=>(a.days||99)-(b.days||99));
      else if(sort.value)list.sort((a,b)=>(a.price-b.price)*(sort.value==='asc'?1:-1));
      const next=new URL(location.href);
      for(const [key,v] of Object.entries({search,days,maxPrice,category,sort:sort.value})) {
        if(v&&v!=='Tất cả')next.searchParams.set(key,v);else next.searchParams.delete(key);
      }
      if(location.protocol!=='file:')history.replaceState(null,'',next);
    }
    $('#results').innerHTML=(home?'':`<p>${list.length} chương trình · <a class="link" href="tours.html">Xóa bộ lọc</a></p>`)+(list.length?grid(list):empty('Chưa tìm thấy hành trình phù hợp'));
  }
  render();
}
const today = new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const dateField=(title,name='date',required=true)=>`<label>${title}<input type="date" name="${name}" min="${today}" ${required?'required':''}></label>`;
const countField=`<label>Số khách<input required name="quantity" type="number" min="1" step="1" value="1"></label>`;
const fields=`<label>Họ và tên<input name="name" autocomplete="name" required pattern=".*\\S.*" maxlength="100"></label>
<label>Điện thoại<input type="tel" required name="phone" autocomplete="tel" pattern="[+0-9 .]{8,20}" title="Nhập số điện thoại liên hệ"></label>
<label class="wide">Email (tùy chọn)<input type="email" autocomplete="email" name="email"></label>
<label class="wide">Nội dung<textarea name="message" rows="3" maxlength="2000"></textarea></label>`;
const selected=tours.find(t=>t.id===Number(params.get('id')||params.get('tourId'))||t.code===params.get('code'));
const note='Giá lấy từ chương trình đã đăng trên wil-travel.com. Vui lòng xác nhận lại lịch, dịch vụ đi kèm và giá trước khi đặt.';
function tourPage(booking){
  const t=selected;
  if(!t){main.innerHTML=empty('Chọn một tour để xem hành trình và hỏi giá');return}
  document.title=(booking?'Yêu cầu báo giá | ':'')+t.name+' | WILTravel';
  main.innerHTML=`<div class="wrap section">
    <a class="link" href="tours.html">${icon('arrow-left')} Danh sách tour</a>
    <h1>${t.name}</h1><p>${t.code} · ${t.duration} · Khởi hành từ ${t.departure==='Liên hệ'?'điểm hẹn cần xác nhận':t.departure}</p>
    <div class="columns"><div><div class="picture"><img src="${t.image}" alt="${t.name}">${heart(t)}</div>
    <h2>${t.itinerary.length?'Lịch trình tham khảo':'Điểm đến'}</h2>
    ${t.itinerary.length?t.itinerary.map(d=>`<p class="day"><strong>${d.day}</strong>${d.title}</p>`).join(''):t.highlights.join(' • ')}
    <p><a class="link" href="${t.source}" target="_blank" rel="noopener">Xem trên wil-travel.com ↗</a></p></div>
    <div><h2>${booking?'Yêu cầu báo giá':'Lên kế hoạch'}</h2>
    <p>Giá tham khảo <strong>${price(t.price)} / khách</strong></p>
    <p>${note}</p>
    <form class="fields">${dateField('Ngày dự kiến')}${countField}
    ${booking?fields:`<button type="button" id="cart" class="btn light wide">${icon('bag-shopping')} Thêm vào giỏ</button>`}
    <button class="btn wide">${booking?'Gửi yêu cầu':'Hỏi lịch và giá'} ${arrow}</button>
    <output class="wide"></output></form></div></div></div>`;
  const form=$('.fields');
  const {date,quantity}=form.elements;
  date.value=params.get('date')||'';
  quantity.value=Number(params.get('quantity'))||1;
  if(!booking){
    $('#cart').onclick=()=>{
      if(!form.reportValidity())return;
      addToCart(t.id,Number(quantity.value),date.value);
      location.href='cart.html';
    };
    form.onsubmit=e=>{
      e.preventDefault();
      location.href='booking.html?id='+t.id+'&'+new URLSearchParams(new FormData(form));
    };
  }else submitRequest(form,t);
}
function saved(){
  const list=tours.filter(t=>isInWishlist(t.id));
  main.innerHTML=`<section class="wrap section"><h1>Tour yêu thích</h1>${list.length?grid(list):empty('Chưa có tour đã lưu')}</section>`;
}
function cart(){
  const items=getCart();
  main.innerHTML=`<section class="wrap section"><h1>Giỏ tour</h1>${items.length?items.map((item,i)=>{
    const t=tours.find(x=>x.id===item.tourId);
    const remove=`<button class="tool" title="Xóa khỏi giỏ" aria-label="Xóa khỏi giỏ" data-remove="${i}">${icon('trash-can')}</button>`;
    if(!t)return `<div class="row">Tour cũ cần chọn lại ${remove}</div>`;
    const date=/^\d{4}-\d{2}-\d{2}$/.test(item.date)?item.date:'';
    const quantity=Number(item.quantity)||1;
    return `<div class="item"><img src="${t.image}" alt=""><div><a class="link" href="${url(t)}">${t.name}</a><br>${date.split('-').reverse().join('/')} · ${price(t.price)} / khách (tham khảo)</div>
    <label>Số khách<input type="number" min="1" required value="${quantity}" data-index="${i}"></label>
    <a class="btn" href="booking.html?id=${t.id}&date=${date}&quantity=${quantity}">Hỏi giá</a>${remove}</div>`
  }).join(''):empty('Giỏ tour đang trống')}</section>`;
  main.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{
    const c=items[b.dataset.remove];removeFromCart(c.tourId,c.date);cart();
  });
  main.querySelectorAll('[data-index]').forEach(el=>el.onchange=()=>{
    const c=items[el.dataset.index];
    if(!el.checkValidity()){el.value=c.quantity;return}
    updateCartQuantity(c.tourId,c.date,el.value);cart();
  });
}
function submitRequest(form,t){
  const btn=form.querySelector('[type=submit]')||form.querySelector('button');
  const out=form.querySelector('output');
  const user=getCurrentUser();
  if(user)for(const k of ['name','phone','email'])form.elements[k].value=k==='name'?[user.lastName,user.firstName].filter(Boolean).join(' '):user[k]||'';
  form.onsubmit=async e=>{
    e.preventDefault();
    const {name,email,phone,message,date,quantity,...rest}=Object.fromEntries(new FormData(form));
    const service=services[page]?.[0]||'Liên hệ';
    const body=t?{customer:{name,phone,email},tourId:t.id,date,quantity:Number(quantity),notes:message}:
      {name,email,phone,service,message:[...Object.entries(rest).filter(([,v])=>v).map(([k,v])=>k+' '+v),date&&'Ngày đi '+date,quantity&&'Số khách '+quantity,message].filter(Boolean).join('\n')};
    if(!body.message&&!t){out.textContent='Vui lòng nhập nội dung cần tư vấn.';return}
    if(location.protocol==='file:'){
      out.innerHTML=`Mở trang qua máy chủ để gửi yêu cầu hoặc liên hệ trực tiếp qua ${mail}.`;return;
    }
    out.textContent='Đang gửi…';btn.disabled=true;
    try{
      const res=await fetch(t?'/api/bookings':'/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      const data=await res.json();
      if(!res.ok||!data.success)throw Error();
      out.textContent=t?'Đã nhận yêu cầu '+data.orderId+'. Vui lòng chờ xác nhận giá và lịch.':'Đã ghi nhận lời nhắn số '+data.contactId+'.';
      if(t){
        const a=document.createElement('a');
        a.href='contact.html?order='+encodeURIComponent(data.orderId)+'#lookup';
        a.textContent=' Tra cứu yêu cầu';a.className='link';out.append(a);
        const orders=getOrders();
        orders.unshift({orderId:data.orderId,tourId:t.id,tourName:t.name,quantity:Number(quantity),date,status:data.booking.status});
        localStorage.setItem('wil_orders',JSON.stringify(orders));
      }
    }catch{
      btn.disabled=false;out.innerHTML=`Chưa xác nhận được yêu cầu. Vui lòng gọi ${phones[0]} hoặc liên hệ ${mail}.`;
    }
  };
}
function contact(){
  const service=services[page];
  const [title,,source]=service||['Liên hệ','','lien-he.html'];
  const field=(label,hint)=>`<label>${label}<input name="${label}" required placeholder="${hint}"></label>`;
  const topics={
    hotels:field('Điểm đến','Đà Lạt')+`<label>Hạng phòng<select name="Phân khúc">${tiers.map(t=>`<option ${params.get("tier")===t?"selected":""}>${t}</option>`).join("")}</select></label>`+dateField('Nhận phòng','Nhận phòng')+dateField('Trả phòng','Trả phòng')+countField,
    flight:field('Điểm đi','TP.HCM')+field('Điểm đến','Hà Nội')+dateField('Ngày đi')+dateField('Ngày về (tùy chọn)','Ngày về',false)+countField,
    'car-rental':field('Nơi đón','Sân bay Tân Sơn Nhất')+field('Nơi đến','Vũng Tàu')+dateField('Ngày đi')+countField,
    visa:field('Quốc gia','Nhật Bản')+field('Mục đích','Du lịch')+countField
  };
  main.innerHTML=banner(title,'WILTravel',service?'hero2':'about-bg1')+`<section class="wrap section columns">
    <div><h2>${service?'Yêu cầu tư vấn':'Gửi lời nhắn'}</h2>
    <form class="fields">${topics[page]||''}${fields}
    <button class="btn wide">Gửi yêu cầu ${arrow}</button><output class="wide"></output></form></div>
    <div><h2>WILTravel</h2><p>${info.name}</p><p>${info.address}</p>
    <p class="link">${phones.join('<br>')}<br>${mail}</p>
    <a class="link" href="${info.website}/${source}">${title} trên wil-travel.com ↗</a>
    <form id="lookup"><h3>Tra cứu yêu cầu tour</h3><input required aria-label="Mã yêu cầu" placeholder="WIL-BK-…" name="order">
    <button class="btn light">${icon('magnifying-glass')} Tra cứu</button><output></output></form>
    </div></section>`;
  const form=$('.fields');
  if(!service)form.elements.message.required=true;
  if(page==='hotels'||page==='flight'){
    const start=form.elements[page==='hotels'?'Nhận phòng':'date'];
    const finish=form.elements[page==='hotels'?'Trả phòng':'Ngày về'];
    start.onchange=()=>finish.min=start.value?new Date(start.valueAsNumber+(page==='hotels'?86400000:0)).toISOString().slice(0,10):today;
  }
  submitRequest(form);
  const lookup=$('#lookup');
  lookup.elements.order.value=params.get('order')||'';
  lookup.onsubmit=async e=>{
    e.preventDefault();
    const out=$('#lookup output');
    const code=lookup.elements.order.value.trim().toUpperCase();
    if(!/^WIL-BK-[0-9A-F]+$/.test(code)){out.textContent='Kiểm tra mã WIL-BK của bạn.';return}
    out.textContent='Đang tra cứu…';
    try{
      const res=await fetch('/api/bookings/'+encodeURIComponent(code));
      const {success,data}=await res.json();
      out.textContent=success?data.tourName+' · '+data.date+' · '+data.status:'Không tìm thấy mã yêu cầu.';
    }catch{out.textContent='Không thể tra cứu lúc này. Vui lòng liên hệ qua điện thoại.'}
  };
  if(params.get('order'))lookup.requestSubmit();
}
function infoPage(){
  const faq=[
    ['Làm sao để đặt tour?','Chọn hành trình, ngày dự kiến và số khách. Gửi yêu cầu để WILTravel kiểm tra chỗ và báo giá. Mã yêu cầu dùng để tra cứu, chưa xác nhận giữ chỗ.'],
    ['Giá trên website còn áp dụng không?',note],
    ['Tôi thanh toán bằng cách nào?',`Hãy xác nhận số tiền, người nhận và phương thức thanh toán qua ${phones[0]} trước khi chuyển tiền. <a class="link" href="https://wil-travel.com/thanh-toan.html">Thông tin thanh toán ↗</a>`],
    ['Có thể đổi lịch hoặc hủy tour không?','Điều kiện và chi phí phụ thuộc từng chương trình. Vui lòng gửi mã yêu cầu và ngày đi cho WILTravel để kiểm tra.'],
    ['Làm sao để kiểm tra yêu cầu?', '<a class="link" href="contact.html#lookup">Tra cứu bằng mã WIL-BK</a> hoặc gọi '+phones.join(' hoặc ')+'.']
  ];
  main.innerHTML=page==='faq'?banner('Câu hỏi thường gặp','Hỗ trợ du khách')+`<section class="wrap section">${faq.map(([q,a])=>`<details class="question"><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>`:
  page==='deals'?banner('Tour khuyến mãi','Liên hệ để xác nhận ưu đãi đang áp dụng','phuquoc')+`<section class="wrap section"><p>Chương trình từng được giới thiệu tại <a class="link" href="https://wil-travel.com/tour-promotion.html">mục khuyến mãi ↗</a>. ${note}</p>${grid(tours.filter(t=>[1016,1017,1001,1018,1002,1003].includes(t.id)))}</section>`:
  banner('Về WILTravel','Du lịch trong nước và quốc tế','about-bg2')+`<section class="wrap section"><h2>${info.name}</h2>
  <p>WILTravel tổ chức tour trong nước và quốc tế. Bạn có thể liên hệ để lên lịch cho đoàn, tìm phòng, thuê xe, mua vé máy bay hoặc hỏi về visa và hộ chiếu.</p>
  <p>Trụ sở tại ${info.address}.</p><p>${phones.join(' · ')} · ${mail}</p>
  <a class="btn" href="contact.html">Liên hệ tư vấn ${arrow}</a><div class="services">${serviceLinks}</div></section>`;
}
switch(page){
  case 'index': case 'tours':catalog(page==='index');break;
  case 'tour-detail': case 'booking':tourPage(page==='booking');break;
  case 'cart':cart();break;
  case 'wishlist':saved();break;
  case 'faq':case 'deals':case 'about':infoPage();break;
  default:contact();
}
if(location.hash==='#lookup')$('#lookup')?.scrollIntoView();
})();
