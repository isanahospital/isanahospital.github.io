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

  /* The dove's two chirps, made by the browser itself (no sound file). Browsers allow sound only after a tap,
     so they come from the dove or the speaker button: two chirps for each tap, then silence. */
  function chirp(ctx,out,t,high,loud){
    var o=ctx.createOscillator(),g=ctx.createGain();
    o.frequency.setValueAtTime(3100*high,t);o.frequency.exponentialRampToValueAtTime(4500*high,t+.06);o.frequency.exponentialRampToValueAtTime(3300*high,t+.15);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(loud,t+.04);g.gain.setValueAtTime(loud,t+.08);g.gain.exponentialRampToValueAtTime(.0001,t+.16);
    o.connect(g);g.connect(out);o.start(t);o.stop(t+.18);
  }
  var Sound=window.AudioContext||window.webkitAudioContext,birds=$('birds'),air=null,ending;
  function chirpTwice(){
    if(birds.getAttribute('aria-pressed')==='true')return; /* a second tap while they sound does not add more */
    if(!air)air=new Sound();
    birds.setAttribute('aria-pressed','true');
    air.resume().then(function(){var t=air.currentTime+.05;chirp(air,air.destination,t,1,.2);chirp(air,air.destination,t+.32,1.06,.16)});
    clearTimeout(ending);ending=setTimeout(function(){birds.setAttribute('aria-pressed','false');air.suspend()},1000);
  }
  if(birds&&Sound){birds.addEventListener('click',chirpTwice);$('dove').addEventListener('click',chirpTwice)}
  else if(birds)birds.hidden=true;

  /* The Email card (Contact us, and the footer of the other pages) opens the visitor's email app. Many computers have none set up, so there the address is copied too. */
  var mailCard=document.querySelector('a[href^="mailto:"]');
  if(mailCard&&navigator.clipboard&&window.matchMedia&&matchMedia('(hover:hover) and (pointer:fine)').matches)mailCard.addEventListener('click',function(){
    navigator.clipboard.writeText('isanahospital@gmail.com').then(function(){
      var note=mailCard.querySelector('.copied'),ask=mailCard.querySelector('.ask');
      note.innerHTML='<span class="te" lang="te">ఈమెయిల్ కాపీ అయింది</span><span class="en" lang="en">Email address copied</span>';ask.hidden=true;
      setTimeout(function(){note.innerHTML='';ask.hidden=false},5000);
    }).catch(function(){});
  });

  /* Contact us: the message form. Web3Forms turns each message into an email to the hospital.
     Its key is in data-key on the form in contact.html. Without a key nothing is sent, and the page says so. */
  var form=$('message-form');
  if(form&&!form.getAttribute('data-key')&&/(^|\.)(github\.io|isanahospital\.com)$/.test(location.hostname))$('write').hidden=true; /* the real website never shows a form that cannot send */
  if(form)(function(){
    var result=$('result'),busy=false,call='<a href="tel:+917799620444">77996 20444</a>';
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

  updateLabels();
  paintHeader();
})();
