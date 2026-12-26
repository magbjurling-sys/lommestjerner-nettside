'use strict';
// One trial for both pages. The language of the page picks the words.
// Everything lives in this one object and is forgotten when the page is left.
(() => {
const el = id => document.getElementById(id);
const nb = document.documentElement.lang === 'nb';
const COST = 8, START = 6, MAX_VALUE = 10;
const stars = n => n + ' ' + (nb ? (n === 1 ? 'stjerne' : 'stjerner') : (n === 1 ? 'star' : 'stars'));

const jobs = nb ? [
  {icon:'🚲', label:'Vaske begge syklene', ask:'Kan jeg vaske begge syklene?', fix:'Kan du skylle bakhjulet også?'},
  {icon:'🧹', label:'Støvsuge stua', ask:'Kan jeg støvsuge stua?', fix:'Kan du støvsuge under sofaen også?'},
  {icon:'🌱', label:'Vanne plantene', ask:'Kan jeg vanne plantene?', fix:'Kan du vanne planten på kjøkkenet også?'},
  {icon:'🧦', label:'Brette klærne', ask:'Kan jeg brette klærne?', fix:'Kan du brette sokkene også?'}
] : [
  {icon:'🚲', label:'Wash both bikes', ask:'Can I wash both bikes?', fix:'Can you rinse the back wheel too?'},
  {icon:'🧹', label:'Vacuum the living room', ask:'Can I vacuum the living room?', fix:'Can you vacuum under the sofa too?'},
  {icon:'🌱', label:'Water the plants', ask:'Can I water the plants?', fix:'Can you water the one in the kitchen too?'},
  {icon:'🧦', label:'Fold the laundry', ask:'Can I fold the laundry?', fix:'Can you fold the socks too?'}
];

const T = nb ? {
  webGuide:'./#nettapp', webLabel:'Bruk nettappen eller koble en familietavle',
  screen:{child:'Adas skjerm', adult:'Pappas skjerm'},
  turn:{child:'Adas tur nå', adult:'Pappas tur nå', none:'Prøven er ferdig'},
  see:{child:'Se Adas skjerm', adult:'Se pappas skjerm'},
  restart:'Start på nytt', cancel:'Avbryt',
  goal:'Kino med venner', myGoal:'Mitt mål', adaGoal:'Adas mål', of:(n) => n+' av '+stars(COST), progress:'Fremgang mot målet',
  before:'Før fredag', optional:'Frivillig ekstrajobb', dadSays:'Pappa skriver', later:'Stjernene gis etterpå.',
  worth:n => stars(n)+' for jobben', waits:n => stars(n)+' venter', got:n => 'Ga '+stars(n),
  quote:ask => '«Jeg vil på kino på fredag. '+ask+'»', own:job => 'Jeg foreslår: '+job+'.',
  idea:['Min plan','Foreslå <em>en jobb</em>', n => 'Du er Ada. Du vil på kino på fredag og mangler '+stars(n)+'. Hvilken ekstrajobb kan du gjøre?'],
  ownHint:'Skriv en annen jobb', ownUse:'Bruk forslaget mitt', ownRule:'La navn, adresse og telefonnummer være utenfor.',
  empty:'Skriv noe først.', used:'Pappa har allerede svart på den jobben. Velg en annen.',
  ready:['Mitt forslag','Spør <em>pappa</em>','Ingenting er avtalt ennå. Pappa svarer på forslaget ditt.'], send:'Send forslag', other:'Velg en annen jobb',
  wait:['Min plan','Venter på <em>en voksen</em>'], waitSent:'Forslaget er sendt. Pappa svarer på forslaget ditt.',
  waitDone:n => 'Pappa sjekker jobben. Du har fortsatt '+stars(n)+'.', sentFlag:'Forslaget er sendt', doneFlag:'Jobben er meldt ferdig',
  offer:['Nytt forslag','Pappa foreslår <em>en endring</em>','Ingenting er avtalt før du sier ja.'], youAsked:'Du foreslo', dadOffers:'Pappa foreslår', accept:'Godta endringen', another:'Foreslå noe annet',
  declined:['Svar fra pappa','Ikke <em>denne jobben</em>', n => 'Du har fortsatt '+stars(n)+'. Hva annet kan du foreslå?'],
  deal:['Avtalen','Dere har <em>en avtale</em>','Gjør jobben først. Pappa sjekker når du er ferdig.'], dealFlag:'Avtalt med pappa', finish:'Meld ferdig',
  pretend:'I prøven kan du late som jobben er gjort.',
  retry:['Samme jobb','Litt <em>igjen</em>', (v,n) => 'Jobben gir fortsatt '+stars(v)+'. Du har '+stars(n)+' nå.'],
  promiseChild:'Pappas løfte', promiseAdult:'Løftet ditt', promise:'Bestille billetter', when:'Kino på fredag', whenReached:'Når Ada er i mål',
  won:['Målet er nådd','Du klarte <em>det!</em>', n => n === COST ? 'Pappa har godkjent jobben. Nå har du 8 av 8 stjerner.' : 'Pappa har godkjent jobben. Du har samlet '+stars(n)+'.'],
  onWay:['Godkjent','Du er <em>i gang!</em>', n => stars(n)+' igjen til målet. Hva mer kan du gjøre?'], approved:'Godkjent',
  open:'Ikke ennå', kept:'Holdt', openChild:'Pappa har ikke krysset av for løftet ennå.', keptChild:'Pappa har krysset av for at han har holdt løftet.',
  idle:['Ingenting å svare på','Ada <em>velger jobb</em>','Du får forslaget når Ada sender det.'],
  asks:['Ny forespørsel','Ada <em>foreslår</em>'], adaAsks:'Ada foreslår', value:n => 'Valgt verdi · '+stars(n), agree:n => 'Avtal '+stars(n), change:'Foreslå endring', no:'Si nei',
  changeForm:['Svar til Ada','Foreslå <em>en endring</em>','Ada må si ja før endringen gjelder.'], jobLabel:'Jobben', valueLabel:'Stjerner for jobben', noteLabel:'Beskjed til Ada (valgfritt)', sendAda:'Send til Ada', less:'Færre stjerner', more:'Flere stjerner', badValue:'Velg 1 til 10 stjerner.',
  valueHelp:n => n < 0 ? 'Da mangler Ada fortsatt '+stars(-n)+'.' : 'Ada er i mål når du godkjenner jobben.',
  noForm:['Svar til Ada','Si nei <em>og fortell hvorfor</em>','Ada kan foreslå noe annet etterpå.'], noLabel:'Kort forklaring', noText:'Det passer ikke denne uka. Kan du foreslå noe annet?',
  waitAda:['Ingenting å gjøre nå','Venter på <em>Ada</em>'], adaOffer:'Ada ser endringen din og svarer selv.', adaDeclined:'Ada har fått svaret ditt og kan foreslå noe annet.', adaWorks:'Ada gjør jobben og melder fra når hun er ferdig.', adaFixes:'Ada har fått den samme jobben tilbake, med beskjeden din.', adaMore:'Jobben er godkjent. Ada kan foreslå en jobb til.',
  check:['Til godkjenning','Er jobben <em>gjort?</em>', (from,to) => 'Sjekk jobben først. Når du godkjenner, går Ada fra '+from+' til '+stars(to)+'.'], adaDone:'Ada er ferdig', agreed:n => stars(n)+' avtalt', approve:n => 'Godkjenn og gi '+stars(n), fix:'Be om en rettelse',
  fixForm:['Svar til Ada','Hva <em>mangler?</em>', n => 'Ada får samme jobb tilbake. Den gir fortsatt '+stars(n)+'.'], fixLabel:'Beskjed til Ada', fixText:'Kan du se over én gang til?', sendBack:'Send tilbake til Ada',
  reached:['Jobben er godkjent','Ada er <em>i mål</em>','Nå gjenstår løftet ditt. Du bestiller billettene selv.'], keep:'Jeg har holdt løftet', notYet:'Ikke ennå',
  later2:'Greit. Ada ser at løftet gjenstår.', keptAdult:'Løftet er krysset av. Ada ser det på sin skjerm.', nothing:'Prøven bestiller ingenting og sender ingen penger.',
  info:'For voksne · Prøven bruker eksempeldata og følger ikke med inn i appen. Faste rutiner holdes utenfor slike avtaler.', setup:'Slik setter dere opp appen', setupHref:'guide.no.html#parent',
  privacy:'Personvern', privacyHref:'https://lommestjerner.no/privacy.no.html', store:'Last ned appen i App Store', storeHref:'https://apps.apple.com/no/app/lommestjerner/id6775283053?l=nb', storeName:'Lommestjerner het tidligere OurFamilyHub.',
  app:'Finnes i App Store', appNote:'For voksne: gratis for opptil to barn, for iPhone og iPad.',
  blink:'Blink på Adas skjerm', faces:{face:'Med ansikt', mark:'Uten ansikt', hide:'Skjul'}
} : {
  webGuide:'index.en.html#nettapp', webLabel:'Use the web app or connect a family board',
  screen:{child:'Ada’s screen', adult:'Dad’s screen'},
  turn:{child:'Ada’s turn now', adult:'Dad’s turn now', none:'You’ve finished the trial'},
  see:{child:'See Ada’s screen', adult:'See Dad’s screen'},
  restart:'Start over', cancel:'Cancel',
  goal:'Movies with friends', myGoal:'My goal', adaGoal:'Ada’s goal', of:(n) => n+' of '+stars(COST), progress:'Progress toward the goal',
  before:'Before Friday', optional:'Optional extra job', dadSays:'Dad says', later:'The stars come afterwards.',
  worth:n => stars(n)+' for the job', waits:n => stars(n)+' waiting', got:n => 'Earned '+stars(n),
  quote:ask => '“I want to go to the movies on Friday. '+ask+'”', own:job => 'My idea: '+job+'.',
  idea:['My plan','Suggest <em>a job</em>', n => 'You’re Ada. You want to go to the movies on Friday and need '+n+' more '+(n === 1 ? 'star' : 'stars')+'. Which extra job could you do?'],
  ownHint:'Write another job', ownUse:'Use my idea', ownRule:'Leave out names, addresses and phone numbers.',
  empty:'Write something first.', used:'Dad has already answered that one. Pick another job.',
  ready:['My idea','Ask <em>Dad</em>','Nothing is agreed yet. Dad will answer your suggestion.'], send:'Send suggestion', other:'Pick another job',
  wait:['My plan','Waiting for <em>a grown-up</em>'], waitSent:'Your suggestion is sent. Dad will answer it.',
  waitDone:n => 'Dad is checking the job. You still have '+stars(n)+'.', sentFlag:'Suggestion sent', doneFlag:'Marked as done',
  offer:['New suggestion','Dad suggests <em>a change</em>','Nothing is agreed until you say yes.'], youAsked:'You suggested', dadOffers:'Dad suggests', accept:'Accept the change', another:'Suggest something else',
  declined:['Dad’s answer','Not <em>this job</em>', n => 'You still have '+stars(n)+'. What else could you suggest?'],
  deal:['Our deal','You have <em>a deal</em>','Do the job first. Dad checks it when you’re done.'], dealFlag:'Agreed with Dad', finish:'Mark as done',
  pretend:'In this trial, you can pretend the job is done.',
  retry:['Same job','A little <em>more to do</em>', (v,n) => 'The job is still worth '+stars(v)+'. You have '+stars(n)+' now.'],
  promiseChild:'Dad’s promise', promiseAdult:'Your promise', promise:'Order the tickets', when:'Movies on Friday', whenReached:'When Ada reaches the goal',
  won:['Goal reached','You <em>did it!</em>', n => n === COST ? 'Dad approved the job. Now you have 8 of 8 stars.' : 'Dad approved the job. You’ve earned '+stars(n)+'.'],
  onWay:['Approved','You’re <em>on your way!</em>', n => stars(n)+' to go. What else could you do?'], approved:'Approved',
  open:'Not yet', kept:'Kept', openChild:'Dad hasn’t checked off his promise yet.', keptChild:'Dad has checked off that he kept his promise.',
  idle:['Nothing to answer','Ada is <em>choosing a job</em>','You’ll get the suggestion when Ada sends it.'],
  asks:['New request','Ada <em>suggests</em>'], adaAsks:'Ada suggests', value:n => 'Chosen value · '+stars(n), agree:n => 'Agree on '+stars(n), change:'Suggest a change', no:'Say no',
  changeForm:['Answer Ada','Suggest <em>a change</em>','Ada must say yes before the change counts.'], jobLabel:'The job', valueLabel:'Stars for the job', noteLabel:'Note to Ada (optional)', sendAda:'Send to Ada', less:'Fewer stars', more:'More stars', badValue:'Choose 1 to 10 stars.',
  valueHelp:n => n < 0 ? 'Ada will still need '+stars(-n)+'.' : 'Ada reaches the goal when you approve the job.',
  noForm:['Answer Ada','Say no <em>and say why</em>','Ada can suggest something else afterwards.'], noLabel:'Short explanation', noText:'It doesn’t fit this week. Can you suggest something else?',
  waitAda:['Nothing to do now','Waiting for <em>Ada</em>'], adaOffer:'Ada can see your change and will answer it herself.', adaDeclined:'Ada has your answer and can suggest something else.', adaWorks:'Ada does the job and tells you when she’s done.', adaFixes:'Ada has the same job back, with your note.', adaMore:'The job is approved. Ada can suggest one more.',
  check:['Ready to check','Is the job <em>done?</em>', (from,to) => 'Check the job first. When you approve, Ada goes from '+from+' to '+stars(to)+'.'], adaDone:'Ada is done', agreed:n => stars(n)+' agreed', approve:n => 'Approve and give '+stars(n), fix:'Ask for a fix',
  fixForm:['Answer Ada','What’s <em>missing?</em>', n => 'Ada gets the same job back. It’s still worth '+stars(n)+'.'], fixLabel:'Note to Ada', fixText:'Can you take one more look?', sendBack:'Send back to Ada',
  reached:['Job approved','Ada <em>made it</em>','Your promise is next. You order the tickets yourself.'], keep:'I kept my promise', notYet:'Not yet',
  later2:'OK. Ada can see that the promise is still open.', keptAdult:'Your promise is checked off. Ada can see it on her screen.', nothing:'This trial orders nothing and sends no money.',
  info:'For parents · The trial uses example data and doesn’t carry over to the app. Regular routines stay outside deals like this.', setup:'How to set up the app', setupHref:'guide.html#parent',
  privacy:'Privacy', privacyHref:'https://lommestjerner.no/privacy.html', store:'Get the app on the App Store', storeHref:'https://apps.apple.com/app/id6775283053', storeName:'MyStellation was previously called OurFamilyHub.',
  app:'Available on the App Store', appNote:'For iPhone and iPad. Free for up to two children.',
  blink:'Blink on Ada’s screen', faces:{face:'With a face', mark:'No face', hide:'Hide'}
};

// idea > ready > sent > (offer | declined) > deal > done > paid. "form" is an answer the adult is writing.
const initial = () => ({step:'idea', view:'child', form:null, job:null, value:COST-START, offer:null, note:'', retry:false, earned:START, used:new Set(), promise:null, cheered:false});
let p = initial();
let look = 'face', mood = 'vaaken', changedAt = 0, wrong = '';
const need = () => Math.max(1, COST - p.earned);
const reached = () => p.earned >= COST;
const turn = () => {
  if(p.step === 'paid') return !reached() ? 'child' : p.promise === 'kept' ? 'none' : 'adult';
  return p.step === 'sent' || p.step === 'done' ? 'adult' : 'child';
};
const jobKey = text => text.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{Cf}]+/gu,'');
const safe = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const art = (glyph,cls='art') => '<span aria-hidden="true" class="'+cls+'">'+glyph+'</span>';
const go = ' <span aria-hidden="true">→</span>';
const btn = (action,label,cls='cta') => '<button type="button" class="'+cls+'" data-do="'+action+'">'+label+'</button>';

// Blink belongs to Ada's screen and never carries a number.
function picture(){
  if(look === 'hide') return '';
  return '<img class="blink'+(mood === 'feirer' ? ' cheer' : '')+'" src="blink/blink-'+(look === 'mark' ? 'merke' : mood)+'.webp" alt="" width="132" height="132">';
}
function blinkChoice(){
  return '<fieldset class="faces"><legend>'+T.blink+'</legend>'+Object.entries(T.faces).map(([id,label]) =>
    '<label><input type="radio" name="blink" value="'+id+'"'+(look === id ? ' checked' : '')+'><span>'+label+'</span></label>').join('')+'</fieldset>';
}
function intro([kicker,title],body){
  const figure = p.view === 'child' ? '<div class="figure" id="figure">'+picture()+'</div>' : '';
  return '<section class="intro">'+figure+'<div class="step"><span>'+kicker+'</span></div><h1 tabindex="-1" id="title" aria-describedby="turn">'+title+'</h1><p class="lead">'+body+'</p></section>';
}
function card(flag,icon,title,detail,cls=''){
  return '<div class="task '+cls+'"><span class="flag">'+flag+'</span><div class="entry">'+art(icon)+'<div><h2><bdi>'+safe(title)+'</bdi></h2><p>'+detail+'</p></div></div></div>';
}
function goal(){
  const shown = Math.min(p.earned,COST);
  return '<div class="track"><span class="flag">'+(p.view === 'child' ? T.myGoal : T.adaGoal)+'</span><div class="entry">'+art('🍿')+'<div><h2>'+T.goal+'</h2><b class="count">'+T.of(shown)+'</b></div></div><progress aria-label="'+T.progress+'" value="'+shown+'" max="'+COST+'"></progress></div>';
}
const panel = (...parts) => '<section class="panel">'+goal()+parts.join('')+'</section>';
const jobCard = (flag,detail,cls) => card(flag,p.job.icon,p.job.label,detail,cls);
const says = () => p.note ? '<div class="says"><span class="flag">'+T.dadSays+'</span><p><bdi>'+safe(p.note)+'</bdi></p></div>' : '';
const small = text => '<p class="small">'+text+'</p>';
const ask = () => T.quote(safe(p.job.ask || T.own(p.job.label)));
const promiseCard = detail => card(p.view === 'child' ? T.promiseChild : T.promiseAdult,'🎟️',T.promise,detail,'promise');
const seeOther = cls => { const other = p.view === 'child' ? 'adult' : 'child'; return btn('switch',T.see[other]+go,cls); };
// Only the grown-up’s screens call this. Ada’s screen never links to a store.
const storeLink = (label,cls) => '<a'+(cls ? ' class="'+cls+'"' : '')+' href="'+T.storeHref+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
function info(ended){
  const web = ended ? '<a class="plain" href="'+T.webGuide+'" target="_blank" rel="noopener noreferrer">'+T.webLabel+' ↗</a>' : '';
  return '<div class="info"><p>'+T.info+' '+T.storeName+'</p><a href="'+T.setupHref+'">'+T.setup+'</a><a href="'+T.privacyHref+'" target="_blank" rel="noopener noreferrer">'+T.privacy+' ↗</a>'+web+storeLink(T.store+' ↗',ended ? '' : 'plain')+'</div>';
}
function textField(id,label,value,max,required){
  return '<p class="field"><label for="'+id+'">'+label+'</label><textarea id="'+id+'" rows="2" maxlength="'+max+'" autocomplete="off" aria-describedby="problem"'+(required ? ' required' : '')+'>'+safe(value)+'</textarea></p>';
}
const problem = '<p class="problem" id="problem" role="alert"></p>';

function childScreen(){
  switch(p.step){
    case 'idea': return [intro(T.idea,T.idea[2](need())), panel()+
      '<div class="grid">'+jobs.map((job,i) => p.used.has(jobKey(job.label)) ? '' : btn('pick-'+i,art(job.icon)+'<span>'+job.label+'</span>','tile')).join('')+'</div>'+
      '<form class="custom" id="custom" autocomplete="off" novalidate><input id="own" aria-describedby="hint problem" autocorrect="off" spellcheck="false" autocomplete="off" maxlength="60" enterkeyhint="go" aria-label="'+T.ownHint+'" placeholder="'+T.ownHint+'" required><button aria-label="'+T.ownUse+'" type="submit">'+go+'</button></form>'+problem+'<p id="hint" class="small">'+T.ownRule+'</p>'];
    case 'ready': return [intro(T.ready,ask()), panel(jobCard(T.ready[0],T.before))+small(T.ready[2])+btn('send',T.send+go)+btn('other',T.other,'mini')];
    case 'sent': return [intro(T.wait,T.waitSent), panel(jobCard(T.sentFlag,T.before))+seeOther()];
    case 'offer': return [intro(T.offer,T.offer[2]), panel(jobCard(T.youAsked,T.before,'old'),card(T.dadOffers,p.job.icon,p.offer.label,T.worth(p.offer.value)+' · '+T.before),says())+btn('accept',T.accept,'cta ok')+btn('other',T.another,'mini')];
    case 'declined': return [intro(T.declined,T.declined[2](p.earned)), panel(jobCard(T.youAsked,T.before,'old'),says())+btn('other',T.another+go)];
    case 'deal': {
      const words = p.retry ? T.retry : T.deal;
      return [intro(words,p.retry ? T.retry[2](p.value,p.earned) : T.deal[2]), panel(p.retry ? says() : '',jobCard(T.dealFlag,T.worth(p.value)+' · '+T.before),p.retry ? '' : promiseCard(T.when))+btn('finish',T.finish)+small(T.pretend)];
    }
    case 'done': return [intro(T.wait,T.waitDone(p.earned)), panel(jobCard(T.doneFlag,T.waits(p.value)))+seeOther()];
    default: return reached() ?
      [intro(T.won,T.won[2](p.earned)), panel(jobCard(T.approved,T.got(p.value),'done'),promiseCard(T.when+' · <b>'+(p.promise === 'kept' ? T.kept : T.open)+'</b>'))+
        small((p.promise === 'kept' ? T.keptChild : T.openChild)+' '+T.nothing)+(p.promise === 'kept' ? btn('new',T.restart) : seeOther())] :
      [intro(T.onWay,T.onWay[2](need())), panel(jobCard(T.approved,T.got(p.value),'done'))+btn('other',T.another+go)];
  }
}
function adultForm(){
  const buttons = label => problem+'<button type="submit" class="cta ok">'+label+go+'</button></form>'+btn('cancel',T.cancel,'mini');
  const open = '<form class="panel" id="answer" autocomplete="off" novalidate>';
  if(p.form === 'change') return [intro(T.changeForm,T.changeForm[2]), open+textField('text',T.jobLabel,p.job.label,60,true)+
    '<div class="field"><label for="value">'+T.valueLabel+'</label><div class="stepper">'+btn('value-less',art('−','')+'<span class="sr">'+T.less+'</span>','dec')+'<input id="value" type="number" inputmode="numeric" min="1" max="'+MAX_VALUE+'" value="'+need()+'" aria-describedby="summary problem" required>'+btn('value-more',art('+','')+'<span class="sr">'+T.more+'</span>','inc')+'</div></div><p class="note" id="summary" role="status"></p>'+
    textField('note',T.noteLabel,'',120,false)+buttons(T.sendAda)];
  if(p.form === 'no') return [intro(T.noForm,T.noForm[2]), open+textField('text',T.noLabel,T.noText,120,true)+buttons(T.sendAda)];
  return [intro(T.fixForm,T.fixForm[2](p.value)), open+jobCard(T.adaDone,T.agreed(p.value))+textField('text',T.fixLabel,p.job.fix || T.fixText,120,true)+buttons(T.sendBack)];
}
function adultScreen(){
  const waiting = (body,...cards) => [intro(T.waitAda,body), panel(...cards)+seeOther()+info()];
  if(p.form) return adultForm();
  switch(p.step){
    case 'idea': case 'ready': return [intro(T.idle,T.idle[2]), panel()+seeOther()+info()];
    case 'sent': return [intro(T.asks,ask()), panel(jobCard(T.adaAsks,T.before+' · '+T.optional),'<p class="note"><b>'+T.value(need())+'</b><br>'+T.later+'</p>',promiseCard(T.whenReached))+
      btn('agree',T.agree(need()),'cta ok')+'<div class="pair">'+btn('change',T.change,'plain')+btn('no',T.no,'plain')+'</div>'+info()];
    case 'offer': return waiting(T.adaOffer,card(T.dadOffers,p.job.icon,p.offer.label,T.worth(p.offer.value)));
    case 'declined': return waiting(T.adaDeclined);
    case 'deal': return waiting(p.retry ? T.adaFixes : T.adaWorks,jobCard(T.optional,T.agreed(p.value)),says());
    case 'done': return [intro(T.check,T.check[2](p.earned,p.earned+p.value)), panel(jobCard(T.adaDone,T.agreed(p.value)))+btn('approve',T.approve(p.value),'cta ok')+btn('fix',T.fix,'plain')+info()];
    default: if(!reached()) return waiting(T.adaMore,jobCard(T.approved,T.got(p.value),'done'));
      return [intro(T.reached,p.promise === 'kept' ? T.keptAdult : p.promise === 'open' ? T.later2 : T.reached[2]),
        panel(promiseCard(T.when+' · <b>'+(p.promise === 'kept' ? T.kept : T.open)+'</b>'))+
        (p.promise === 'kept' ? storeLink(T.app,'cta')+small(T.appNote) : '<div class="pair">'+btn('keep',T.keep,'plain')+(p.promise ? '' : btn('not-yet',T.notYet,'plain'))+'</div>')+
        small(T.nothing)+seeOther()+(p.promise === 'kept' ? btn('new',T.restart,'mini') : '')+info(p.promise === 'kept')];
  }
}
function render(focus=true){
  mood = p.step === 'sent' || p.step === 'done' ? 'hviler' : 'vaaken';
  if(p.view === 'child' && p.step === 'paid' && reached() && !p.cheered){ mood = 'feirer'; p.cheered = true; }
  const [left,right] = p.view === 'child' ? childScreen() : adultScreen();
  const other = p.view === 'child' ? 'adult' : 'child';
  el('main').className = 'container role-'+p.view;
  el('screen').className = p.view;
  el('screen').textContent = T.screen[p.view];
  el('next').textContent = T.turn[turn()];
  el('switch').textContent = T.see[other];
  el('nav').innerHTML = p.job ? btn('reset','<span aria-hidden="true">↻</span> '+T.restart,'btn') : '';
  el('main').innerHTML = left+'<div class="board">'+right+(p.view === 'child' ? blinkChoice() : '')+'</div>';
  wrong = '';
  if(p.form === 'change') readValue();
  if(focus){
    changedAt = Date.now();
    el('title').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
}
function readValue(){
  const n = el('value').valueAsNumber, ok = Number.isInteger(n) && n >= 1 && n <= MAX_VALUE;
  el('summary').textContent = ok ? T.valueHelp(p.earned+n-COST) : T.badValue;
  return ok ? n : 0;
}
function complain(id,text){
  if(wrong) fixed(wrong);
  wrong = id;
  el('problem').textContent = text;
  el(id).setAttribute('aria-invalid','true');
  el(id).focus();
}
// The message goes away as soon as the field it was about is changed.
function fixed(id){
  if(wrong !== id) return;
  el('problem').textContent = '';
  el(id).setAttribute('aria-invalid','false');
  wrong = '';
}
function pick(job){
  if(p.step !== 'idea' || p.view !== 'child') return;
  p.job = job; p.step = 'ready'; p.note = ''; p.retry = false; p.offer = null;
  render();
}
// Terms take effect only here. The value stays with the job until it is approved, also when it is sent back.
function agree(label,value){
  p.job = {...p.job, label, fix:label === p.job.label ? p.job.fix : T.fixText};
  p.value = value; p.step = 'deal'; p.note = ''; p.retry = false;
  render();
}
const can = {
  child:{
    ready:{send:() => { p.step = 'sent'; render(); }, other:newIdea},
    offer:{accept:() => agree(p.offer.label,p.offer.value), other:newIdea},
    declined:{other:newIdea},
    deal:{finish:() => { p.step = 'done'; render(); }},
    paid:{other:() => { if(!reached()) newIdea(); }, new:() => { if(p.promise === 'kept') restart(); }}
  },
  adult:{
    sent:{agree:() => agree(p.job.label,need()), change:() => write('change'), no:() => write('no')},
    done:{approve, fix:() => write('fix')},
    paid:{keep:() => { if(reached()){ p.promise = 'kept'; render(); } }, 'not-yet':() => { if(reached() && !p.promise){ p.promise = 'open'; render(); } }, new:() => { if(p.promise === 'kept') restart(); }}
  }
};
// Looking at the other screen must not cost anyone what they were writing. Nothing leaves this page.
function swap(){
  const fields = ['text','note','value','own'].filter(id => el(id)).map(id => [id,el(id).value]);
  p.away = {...p.away, [p.view]:{step:p.step, form:p.form, fields}};
  p.view = p.view === 'child' ? 'adult' : 'child';
  const kept = p.away[p.view]?.step === p.step ? p.away[p.view] : null;
  p.form = kept ? kept.form : null;
  render();
  if(kept) for(const [id,value] of kept.fields) if(el(id)) el(id).value = value;
  if(p.form === 'change') readValue();
}
function newIdea(){ p.step = 'idea'; p.job = null; p.offer = null; p.note = ''; p.retry = false; render(); }
function write(form){ p.form = form; render(); }
function approve(){
  // The step changes in the same call, so a second tap finds nothing to approve.
  p.step = 'paid';
  p.used.add(jobKey(p.job.label));
  p.earned += p.value;
  p.note = ''; p.retry = false;
  render();
}
function restart(){ p = initial(); render(); }
function answer(){
  const text = el('text').value.trim();
  if(!jobKey(text)) return complain('text',T.empty);
  if(p.form === 'change'){
    const value = readValue();
    if(!value) return complain('value',T.badValue);
    p.offer = {label:text, value}; p.note = el('note').value.trim(); p.step = 'offer';
  } else if(p.form === 'no'){
    p.used.add(jobKey(p.job.label)); p.note = text; p.step = 'declined';
  } else {
    p.note = text; p.retry = true; p.step = 'deal';
  }
  p.form = null;
  render();
}
document.addEventListener('input',e => { fixed(e.target.id); if(e.target.id === 'value' && p.form === 'change') readValue(); });
document.addEventListener('change',e => {
  if(e.target.name !== 'blink' || p.view !== 'child') return;
  look = e.target.value;
  el('figure').innerHTML = picture();
});
document.addEventListener('submit',e => {
  e.preventDefault();
  if(el('reset').open) return;
  if(e.target.id === 'answer' && p.form) return answer();
  if(e.target.id !== 'custom' || p.step !== 'idea') return;
  const label = el('own').value.trim();
  if(!jobKey(label)) return complain('own',T.empty);
  if(p.used.has(jobKey(label))) return complain('own',T.used);
  pick(jobs.find(job => jobKey(job.label) === jobKey(label)) || {icon:'⭐', label});
});
// A fast second tap lands on whatever the new screen put in the same place: a button, a Blink choice or a link.
// Some phones report it as a new single tap, so the time since the change decides. Keyboard clicks have detail 0.
const tooSoon = e => e.detail > 0 && Date.now()-changedAt < 400;
document.addEventListener('mousedown',e => { if(tooSoon(e)) e.preventDefault(); });
document.addEventListener('click',e => {
  if(tooSoon(e)) return e.preventDefault();
  const control = e.target.closest('button[data-do]');
  if(!control) return;
  const action = control.dataset.do, steps = action === 'value-less' || action === 'value-more';
  if(e.detail > 1 && !steps) return;
  if(el('reset').open){
    if(action === 'stay' || action === 'clear'){ el('reset').close(); changedAt = Date.now(); }
    if(action === 'clear') restart();
    return;
  }
  if(action === 'reset'){ changedAt = Date.now(); return el('reset').showModal(); }
  if(action === 'switch') return swap();
  if(action === 'cancel' && p.form){ p.form = null; return render(); }
  if(steps){
    if(p.form !== 'change') return;
    const now = readValue() || need();
    el('value').value = String(Math.min(MAX_VALUE,Math.max(1,now+(action === 'value-more' ? 1 : -1))));
    fixed('value'); readValue();
    return;
  }
  if(p.form) return;
  if(action.startsWith('pick-')) return pick(jobs[Number(action.slice(5))]);
  can[p.view][p.step]?.[action]?.();
});
function forget(){ el('reset').close(); p = initial(); look = 'face'; render(false); }
window.addEventListener('pagehide',forget);
window.addEventListener('pageshow',e => { if(e.persisted) forget(); });
render(false);
})();
