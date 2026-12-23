(function(){
  var BASE="https://po-ru4.click/register?utm_campaign=817490&utm_source=affiliate&utm_medium=sr&a=wCuuBHCSyqdebi&al=1809447&ac=staken&cid=990133&code=50START";
  var $=function(i){return document.getElementById(i)};
  var id=(new URLSearchParams(location.search).get("c")||"").toLowerCase();
  if(!/^[a-f0-9]{32}$/.test(id)){try{id=localStorage.getItem("staken_cid")||""}catch(e){}}
  if(!/^[a-f0-9]{32}$/.test(id)){location.replace("/#pricing");return}
  try{localStorage.setItem("staken_cid",id);if(location.search&&localStorage.getItem("staken_cid")===id)history.replaceState(null,"",location.pathname)}catch(e){} // the id opens the key: keep it out of the address bar and history
  $("reg").href=BASE+"&click_id="+id;
  var opened=false,STEP1="Нужен новый аккаунт по нашей ссылке. Регистрация откроется в новой вкладке, эта страница останется открытой.",BACK="Регистрация открыта в новой вкладке. Создайте аккаунт, вернитесь сюда и введите его ID.";
  try{opened=sessionStorage.getItem("aera_reg")==="1"}catch(e){}
  function regBtn(done){$("reg").classList.toggle("hide",!!done);$("reg").textContent=opened?"Открыть ещё раз":"Открыть регистрацию";$("reg").className=$("reg").className.replace(opened?"btn go":"btn gh",opened?"btn gh":"btn go")}
  $("reg").addEventListener("click",function(){opened=true;try{sessionStorage.setItem("aera_reg","1")}catch(e){}setTimeout(function(){render(last)},50)});
  function set(n,cls,txt){var e=$("s"+n);e.className="step2 "+cls;if(txt)$("t"+n).textContent=txt}
  var timer,editing=false,last={};
  var ERR={
    bad_uid:"Введите ID из цифр, без букв и пробелов (от 4 до 15 цифр).",
        uid_taken:"Этот ID уже привязан к другой сессии. Напишите менеджеру в Telegram.",
    too_many:"Слишком много попыток. Напишите менеджеру в Telegram.",
    server:"Не удалось отправить ID. Проверьте интернет и попробуйте ещё раз."
  };
  function showForm(show){$("uf").classList.toggle("hide",!show);$("ch").classList.toggle("hide",show||last.state==="key")}
  function render(d){
    last=d;var st=d.state,min=d.min||100,confirmed=["uid_ok","low","dup","empty","key"].indexOf(st)>=0;
    // шаг 1
    if(d.reg||confirmed||st==="uid_wait"&&d.reg)set(1,"done","Регистрация подтверждена."),regBtn(true);
    else if(st==="uid_wait")set(1,"now","Ждём подтверждение регистрации от Pocket Option. Если вы уже зарегистрировались, подождите пару минут.");
    else set(1,"now",opened?BACK:STEP1);
    if(!(d.reg||confirmed))regBtn(false);
    // шаг 2
    if(confirmed){set(2,"done","ID "+d.uid+" подтверждён.");if(!editing)showForm(false)}
    else if(st==="uid_wait"){set(2,"now","ID "+d.uid+" сохранён. Ждём, когда Pocket Option сообщит о регистрации.");if(!editing)showForm(false)}
    else if(st==="taken"){set(2,"bad","ID "+d.uid+" уже привязан к другой сессии. Напишите менеджеру.");showForm(true)}
    else if(st==="mismatch"){set(2,"now","ID "+d.uid+" пока не найден среди регистраций по вашей ссылке. Если аккаунт создан только что, подождите пару минут и нажмите «Проверить сейчас». Если вы ошиблись, введите ID заново. ");showForm(true)}
    else{set(2,d.reg||opened?"now":"","Введите ID аккаунта (цифры рядом с аватаркой в Pocket Option).");showForm(true)}
    // шаг 3
    if(d.ftd&&d.dep>=min)set(3,"done","Депозит $"+d.dep.toFixed(2)+" подтверждён.");
    else if(d.ftd)set(3,"now","Получен депозит $"+d.dep.toFixed(2)+". Для ключа нужно от $"+min+", пополните счёт ещё.");
    else set(3,confirmed?"now":"","Пополните счёт на Pocket Option от $"+min+".");
    // шаг 4
    if(st==="key"){
      set(4,"done","Ключ выдан.");$("key").textContent=d.key;$("kb").classList.remove("hide");
      $("ch").classList.add("hide");clearInterval(timer);
    }else if(st==="empty")set(4,"now","Депозит подтверждён. Ключ выдаст менеджер в Telegram в ближайшее время.");
    else if(st==="dup")set(4,"now","Для этого аккаунта ключ уже выдавался. Напишите менеджеру.");
    else set(4,"","Появится автоматически после подтверждения депозита.");
  }
  async function poll(){
    try{
      var r=await fetch("/api/status?c="+id,{cache:"no-store"});
      render(await r.json());
    }catch(e){}
  }
  $("uf").addEventListener("submit",async function(ev){
    ev.preventDefault();
    var v=$("uid").value.replace(/\D/g,"");$("ue").textContent="";
    if(v.length<4){$("ue").textContent=ERR.bad_uid;return}
    $("ub").disabled=true;
    try{
      var r=await fetch("/api/bind",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({c:id,uid:v})});
      var d=await r.json();
      if(d.ok){editing=false;render(d)}else $("ue").textContent=ERR[d.error]||ERR.server;
    }catch(e){$("ue").textContent=ERR.server}
    $("ub").disabled=false;
  });
  $("ch").addEventListener("click",function(){editing=true;showForm(true);$("uid").value=last.uid||"";$("uid").focus()});
  $("chk").addEventListener("click",poll);
  $("cp").addEventListener("click",function(){
    var k=$("key").textContent;
    (navigator.clipboard?navigator.clipboard.writeText(k):Promise.reject()).then(function(){$("cp").textContent="Скопировано ✓"},function(){
      var r=document.createRange();r.selectNodeContents($("key"));var s=getSelection();s.removeAllRanges();s.addRange(r)});
  });
  poll();timer=setInterval(poll,6000);
})();
