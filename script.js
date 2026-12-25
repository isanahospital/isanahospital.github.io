(function(){
  'use strict';
  var page=document.documentElement;
  var $=function(id){return document.getElementById(id)};
  var all=function(sel){return [].slice.call(document.querySelectorAll(sel))};
  var header=$('header'),nav=$('nav'),menuButton=$('menu');

  /* Text is switched by style.css. This updates picture descriptions and labels for screen readers. */
  function updateLabels(){
    var lang=page.lang;
    all('[data-label-te]').forEach(function(el){el.setAttribute('aria-label',el.getAttribute('data-label-'+lang))});
    all('[data-alt-te]').forEach(function(el){el.alt=el.getAttribute('data-alt-'+lang)});
  }

  /* The top bar is clear over the sky and turns white after that. */
  function paintHeader(){header.classList.toggle('solid',window.scrollY>40||page.classList.contains('menu-open'))}
  window.addEventListener('scroll',paintHeader,{passive:true});

  /* Phone menu */
  function setMenu(open){
    page.classList.toggle('menu-open',open);
    menuButton.setAttribute('aria-expanded',String(open));
    paintHeader();
  }
  menuButton.addEventListener('click',function(){setMenu(!page.classList.contains('menu-open'))});
  nav.addEventListener('click',function(e){if(e.target.closest('a'))setMenu(false)});
  document.addEventListener('click',function(e){if(!e.target.closest('#header'))setMenu(false)});
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&page.classList.contains('menu-open')){setMenu(false);menuButton.focus()}
  });

  /* The section being read stays in view when the language changes.
     The choice is remembered only when the visitor taps the button. */
  $('language').addEventListener('click',function(){
    var reading=all('main section').filter(function(s){return s.getBoundingClientRect().bottom>140})[0];
    var before=reading?reading.getBoundingClientRect().top:0;
    page.lang=page.lang==='te'?'en':'te';
    updateLabels();
    if(reading&&before<0)window.scrollBy({top:reading.getBoundingClientRect().top-Math.max(before,-40),behavior:'instant'});
    barCheck();
    try{localStorage.setItem('isana-lang',page.lang)}catch(e){}
  });

  /* Phones: the bottom bar steps aside only while call, WhatsApp and directions are all on the screen (Home only). */
  var lastButton=document.querySelector('.act a:last-of-type');
  function barCheck(){if(!lastButton)return;var r=lastButton.getBoundingClientRect(),spare=r.height*.1;$('call-bar').classList.toggle('away',r.top>=-spare&&r.bottom<=innerHeight+spare)}
  barCheck();addEventListener('scroll',barCheck,{passive:true});addEventListener('resize',barCheck);addEventListener('load',barCheck);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(barCheck);
  /* On a slow phone the letters can arrive late and move the buttons, so look again whenever the first screen changes size */
  if(lastButton&&window.ResizeObserver){var watch=new ResizeObserver(barCheck);all('.first,.say,.act').forEach(function(el){watch.observe(el)})}

  /* Bird sounds, made by the browser itself (no sound file). Browsers allow sound only after a tap,
     so they start from the dove or the speaker button, and stop by themselves. */
  function sing(ctx,out,at,kind){
    function note(t,len,path,loud,wobble){
      var o=ctx.createOscillator(),g=ctx.createGain(),n=path.length-1;
      o.frequency.setValueAtTime(path[0],t);
      for(var i=1;i<=n;i++)o.frequency.exponentialRampToValueAtTime(path[i],t+len*i/n);
      if(wobble){var w=ctx.createOscillator(),d=ctx.createGain();w.frequency.value=wobble[0];d.gain.value=wobble[1];w.connect(d);d.connect(o.frequency);w.start(t);w.stop(t+len)}
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(loud,t+len*.25);g.gain.setValueAtTime(loud,t+len*.55);g.gain.exponentialRampToValueAtTime(.0001,t+len);
      o.connect(g);g.connect(place);o.start(t);o.stop(t+len+.02);
    }
    var r=Math.random,k=.92+r()*.16,loud=.35+r()*.4,i,t=at,place=out;
    if(ctx.createStereoPanner){place=ctx.createStereoPanner();place.pan.value=kind==='coo'?.15:r()*1.4-.7;place.connect(out)}
    if(kind==='coo'){note(t,.24,[470,520,500],.5);note(t+.34,.62,[520,610,585,540],.75,[6,5]);note(t+1.1,.5,[500,515,470],.5)}
    else if(kind==='whistle'){note(t,.2,[2700*k,3250*k],loud*.7,[28,35]);note(t+.27,.3,[3050*k,2500*k,2420*k],loud*.7,[24,30])}
    else if(kind==='trill')for(i=0;i<9;i++)note(t+i*.062,.045,[4300*k,5300*k,4700*k],loud*.45*(.5+i/16));
    else for(i=0;i<3+Math.floor(r()*3);i++){note(t,.085,[3300*k,4500*k,3500*k],loud*.6);t+=.13+r()*.05}
  }
  var Sound=window.AudioContext||window.webkitAudioContext,birds=$('birds'),air=null,volume,later=[];
  function quiet(){
    later.forEach(clearTimeout);later=[];birds.setAttribute('aria-pressed','false');
    if(air){volume.gain.setTargetAtTime(0,air.currentTime,.12);later.push(setTimeout(function(){air.suspend()},900))}
  }
  function startBirds(){
    if(!air){
      air=new Sound();volume=air.createGain();volume.gain.value=0;
      var echo=air.createDelay(1),back=air.createGain(),wet=air.createGain();
      echo.delayTime.value=.19;back.gain.value=.3;wet.gain.value=.22;
      volume.connect(air.destination);volume.connect(echo);echo.connect(back);back.connect(echo);echo.connect(wet);wet.connect(air.destination);
    }
    later.forEach(clearTimeout);later=[];birds.setAttribute('aria-pressed','true');
    air.resume();volume.gain.cancelScheduledValues(0);volume.gain.setTargetAtTime(.45,air.currentTime,.15);
    var kinds=['coo','chirp','whistle','chirp','trill','chirp','coo','whistle','trill','chirp'],when=0;
    for(var i=0;i<20;i++){(function(kind){later.push(setTimeout(function(){sing(air,volume,air.currentTime+.05,kind)},when))})(kinds[i%10]);when+=700+Math.random()*900+(kinds[i%10]==='coo'?900:0)}
    later.push(setTimeout(quiet,when+1200));
  }
  function toggleBirds(){birds.getAttribute('aria-pressed')==='true'?quiet():startBirds()}
  if(birds&&Sound){
    birds.addEventListener('click',toggleBirds);$('dove').addEventListener('click',toggleBirds);
    document.addEventListener('visibilitychange',function(){if(document.hidden&&air)quiet()});
    if('IntersectionObserver' in window)new IntersectionObserver(function(seen){if(!seen[0].isIntersecting&&birds.getAttribute('aria-pressed')==='true')quiet()}).observe($('dove'));
  }else if(birds)birds.hidden=true;

  /* Contact us: the message form. Web3Forms turns each message into an email to the hospital.
     Its key is in data-key on the form in contact.html. Without a key nothing is sent, and the page says so. */
  var form=$('message-form');
  if(form&&!form.getAttribute('data-key')&&/(^|\.)(github\.io|isanahospital\.com)$/.test(location.hostname))$('write').hidden=true; /* the real website never shows a form that cannot send */
  if(form)(function(){
    var result=$('result'),busy=false,call='<a href="tel:+918869246555">08869 246555</a>';
    var say={
      sent:['మీ మెసేజ్ వెళ్లింది. ధన్యవాదాలు.','Your message has been sent. Thank you.'],
      failed:['మెసేజ్ వెళ్లలేదు. మళ్లీ ప్రయత్నించండి, లేదా కాల్ చేయండి: '+call,'The message was not sent. Please try again, or call '+call],
      draft:['ఇది నమూనా మాత్రమే, కాబట్టి మెసేజ్ వెళ్లలేదు. దయచేసి కాల్ చేయండి: '+call,'This form is not connected yet, so nothing was sent. Please call '+call]
    };
    var fine={
      name:function(v){return v.length>1},
      phone:function(v){var n=v.replace(/[\u0c66-\u0c6f]/g,'0').replace(/\D/g,'').length;return n>=10&&n<=15},
      email:function(v){return !v||/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)},
      message:function(v){return v.length>1}
    };
    var ids=Object.keys(fine),value=function(id){return $('f-'+id).value.trim()};
    function mark(id){
      var bad=!fine[id](value(id)),input=$('f-'+id);
      $('box-'+id).classList.toggle('bad',bad);input.setAttribute('aria-invalid',String(bad));
      if(bad)input.setAttribute('aria-describedby','wrong-'+id);else input.removeAttribute('aria-describedby');
      return bad;
    }
    function show(kind){
      result.className='result'+(kind==='sent'?'':' problem');
      result.innerHTML=kind?'<span class="te" lang="te">'+say[kind][0]+'</span><span class="en" lang="en">'+say[kind][1]+'</span>':'';
      if(kind)result.scrollIntoView({block:'nearest'});
    }
    function setBusy(on){busy=on;form.classList.toggle('busy',on);$('send').setAttribute('aria-disabled',String(on))}
    ids.forEach(function(id){$('f-'+id).addEventListener('input',function(){if($('box-'+id).classList.contains('bad'))mark(id)})});
    $('send').addEventListener('click',function(e){
      e.preventDefault();if(busy)return;
      show('');
      var wrong=ids.filter(mark);
      if(wrong.length){$('f-'+wrong[0]).focus();return}
      var key=form.getAttribute('data-key');if(!key){show('draft');return}
      var mail={access_key:key,subject:'Isana website: message from '+value('name'),from_name:'Isana website',name:value('name'),phone:value('phone'),message:value('message')};
      if(value('email'))mail.email=value('email');
      var stop=window.AbortController?new AbortController():null,timer=setTimeout(function(){if(stop)stop.abort()},25000);
      setBusy(true);
      fetch('https://api.web3forms.com/submit',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(mail),signal:stop?stop.signal:undefined})
        .then(function(r){return r.json().then(function(j){return r.ok&&j.success===true})})
        .catch(function(){return false})
        .then(function(ok){clearTimeout(timer);setBusy(false);if(ok)form.reset();show(ok?'sent':'failed')});
    });
  })();

  $('year').textContent=new Date().getFullYear();
  updateLabels();
  paintHeader();
})();
