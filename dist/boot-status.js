// No module dependency: an interrupted entry/module fetch should offer a real
// retry instead of leaving the disabled loading control on screen forever.
window.addEventListener('error',function(e){
 if(e.target?.id!=='wm-entry')return;
 const b=document.getElementById('start');if(!b?.hasAttribute('aria-busy'))return;
 b.removeAttribute('aria-busy');b.disabled=false;b.textContent='Tải lại trò chơi';
 document.querySelector('#intro p').textContent='Không tải được tệp trò chơi. Kiểm tra kết nối rồi thử lại.';b.onclick=()=>location.reload();
},true);
