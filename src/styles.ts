import { BUILD_PALETTE } from './design.js';
import { SERIF_FONT } from './font.js';

export const css = `
@font-face{font-family:Instrument;src:url(data:font/woff2;base64,${SERIF_FONT}) format('woff2');font-display:swap}

:root{--paper:${BUILD_PALETTE.paper};--ink:${BUILD_PALETTE.ink};--orange:${BUILD_PALETTE.orange};--acid:${BUILD_PALETTE.acid};--line:${BUILD_PALETTE.ink}40}

*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.5 Arial,Helvetica,sans-serif}
a{color:inherit}
button,input{font:inherit}
a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid currentColor;outline-offset:5px}
button[hidden]{display:none!important}
::selection{background:var(--ink);color:var(--paper)}

main{overflow:hidden}
.story{max-width:1600px;margin:auto;padding:0 40px}
nav{height:94px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--line);gap:20px}
nav a{text-decoration:none;font-size:22px;letter-spacing:-1px;font-weight:800}
.wordmark-dot{color:var(--orange)}
nav span,.label,.eyebrow,.kicker{font:11px/1.4 'Courier New',monospace;letter-spacing:.09em;text-transform:uppercase}
.nav-note{display:flex;gap:40px}
h1,h2,h3,p{margin-top:0}
h1,h2,h3{font-weight:800;letter-spacing:-.065em;line-height:.94}
h1{font-size:clamp(64px,7.8vw,124px)}
h2{font-size:clamp(48px,5.8vw,86px)}
h3{font-size:48px}
em,.serif{font-family:Instrument,Georgia,serif;font-weight:400;letter-spacing:-.035em}
.label,.eyebrow,.kicker{display:block}
.small{font-size:12px;line-height:1.6;opacity:.75}
.section-head{display:flex;justify-content:space-between;gap:32px;margin-bottom:36px}
.section-head h2{max-width:800px;margin-bottom:0}
.section-head .label{flex-shrink:0;padding-top:8px}
.download{display:inline-flex;align-items:center;justify-content:center;padding:15px 20px;border:1px solid currentColor;text-decoration:none;cursor:pointer;background:transparent;color:inherit;font-size:13px;line-height:1.3}
.download:hover{background:var(--ink);color:var(--paper)}

/* A coding-native editorial poster with cut-corner prompt artwork. */
.landing{display:grid;grid-template-columns:1.1fr 1fr;gap:5%;align-items:center;min-height:740px;padding:70px 0 90px}
.landing .kicker{margin-bottom:30px}
.landing h1{margin-bottom:28px;max-width:730px}
.landing h1 em{color:var(--orange)}
.landing-copy>p{max-width:440px;color:#4d5148;font-size:17px;line-height:1.65}
.command{display:flex;align-items:center;justify-content:space-between;gap:20px;max-width:470px;margin:30px 0 14px;padding:18px 18px 18px 22px;background:var(--ink);color:var(--paper)}
.command code{font:15px 'Courier New',monospace;white-space:nowrap}
.command button{border:1px solid #eeeadd66;color:var(--paper);background:transparent;font-size:12px;padding:7px 11px;cursor:pointer}
.command button:hover{background:var(--paper);color:var(--ink)}
.command-note{font:11px/1.6 'Courier New',monospace;color:#555b50}
.fake-sample{max-width:470px;margin-top:24px;border-top:1px solid var(--ink);padding-top:16px}
.fake-sample p{font-size:13px;color:#555b50;margin:8px 0 12px}
.sample-code{border:1px solid var(--line);margin-bottom:12px;background:#eeeadd66}
.sample-code-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 10px;border-bottom:1px solid var(--line)}
.sample-code-head span{font:10px 'Courier New',monospace;letter-spacing:.08em;text-transform:uppercase}
.sample-code-head button{border:1px solid var(--line);background:transparent;color:inherit;padding:5px 9px;cursor:pointer;font:10px 'Courier New',monospace;letter-spacing:.06em;text-transform:uppercase}
.sample-code-head button:hover{background:var(--ink);color:var(--paper)}
.sample-code pre{max-height:280px;overflow:auto;margin:0;padding:14px;font:10px/1.5 'Courier New',monospace;white-space:pre-wrap;overflow-wrap:anywhere}
.fake-command{margin:0;padding:14px 16px;background:var(--ink);color:var(--paper);font:12px/1.5 'Courier New',monospace;white-space:pre-wrap;overflow-wrap:anywhere}
.poster-wrap{position:relative;padding:30px 14px 0 0}
.poster-wrap:before{content:'';position:absolute;inset:36px 0 -14px 24px;background:var(--ink);transform:rotate(4deg)}
.sample-poster{position:relative;background:var(--orange);padding:30px;aspect-ratio:.89;transform:rotate(-4deg);display:flex;flex-direction:column;justify-content:space-between;border:1px solid var(--ink)}
.sample-meta{display:flex;justify-content:space-between;gap:12px;font:10px 'Courier New',monospace;letter-spacing:.08em;text-transform:uppercase}
.sample-poster h2{font:clamp(36px,4vw,60px)/.95 Instrument,Georgia,serif;letter-spacing:-.04em;max-width:70%;margin:24px 0 0}
.sample-art{width:52%;position:absolute;right:-4%;top:26%;transform:rotate(9deg)}
.sample-art svg{width:100%;height:auto}
.sample-number{font-size:clamp(110px,13vw,205px);font-weight:800;letter-spacing:-.1em;line-height:1;color:var(--paper);position:relative;margin-top:40px}
.sample-unit{font:11px 'Courier New',monospace;letter-spacing:.08em;text-transform:uppercase;margin:6px 0 25px}
.sample-bottom{display:flex;justify-content:space-between;gap:10px;border-top:1px solid var(--line);padding-top:16px;font-size:12px}
.sample-caption{position:relative;text-align:center;margin:32px 0 0;font:10px 'Courier New',monospace;letter-spacing:.08em;text-transform:uppercase}
.tape{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:23px 0;border-top:1px solid var(--ink);border-bottom:1px solid var(--ink);font:11px 'Courier New',monospace;letter-spacing:.08em;text-transform:uppercase}
.agent-chip{display:inline-flex;align-items:center;gap:10px;white-space:nowrap;font:12px/1.3 Arial,Helvetica,sans-serif;text-transform:none;letter-spacing:0}
.agent-chip small{font-size:10px;opacity:.7}
.agent-icon{width:38px;height:38px;display:inline-flex;align-items:center;justify-content:center;background:var(--paper);border:1px solid var(--line);padding:6px;flex-shrink:0}
.agent-icon-dark{background:var(--ink);border-color:var(--ink)}
.agent-icon svg{width:100%;height:100%;display:block}
.manual-import{font-size:10px}
.toolkit{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:24px 0;border-bottom:1px solid var(--line)}
.toolkit>div{display:flex;gap:22px;flex-wrap:wrap}
.toolkit .agent-icon{width:46px;height:46px;padding:8px}

.intro{padding:100px 0}
.intro h2{max-width:1000px}
.intro h2 em{color:var(--orange)}
.liner-notes{display:grid;grid-template-columns:repeat(3,1fr);gap:40px;margin-top:60px}
.liner-note{border-top:1px solid var(--ink);padding-top:16px}
.liner-note .label{margin-bottom:35px}
.liner-note h3{font-size:29px;letter-spacing:-.045em;margin-bottom:16px}
.liner-note p{color:#555b50;font-size:15px;max-width:340px}
.privacy{background:var(--ink);color:var(--paper);padding:60px;display:grid;grid-template-columns:1.2fr 1fr;gap:70px}
.privacy h2{margin:24px 0 0}
.privacy p{color:#ced0c6;font-size:15px}
.privacy .download{margin-top:15px}
.privacy .download:hover{background:var(--paper);color:var(--ink)}

.tokenmaxxing{border-top:1px solid var(--ink)}
.tokenmaxxing .section-head{align-items:flex-end}
.tokenmaxxing h2{margin:20px 0 0}
.token-total{display:flex;flex-direction:column;flex-shrink:0}
.token-total strong{font-size:clamp(56px,7vw,100px);line-height:1;letter-spacing:-.075em;color:var(--orange)}
.token-breakdown{display:flex;flex-wrap:wrap;gap:32px 64px;margin:36px 0}
.token-breakdown dd{margin:8px 0 0;font-size:24px;overflow-wrap:anywhere}
.model-highlights{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:32px;margin:40px 0 24px}
.model-highlight{display:flex;flex-direction:column;gap:14px;border-top:1px solid var(--line);padding-top:18px;min-width:0}
.model-highlight strong{font-size:clamp(22px,3vw,40px);line-height:1.15;letter-spacing:-.04em;overflow-wrap:anywhere}
.model-highlight p{margin:0}
.bill{border-top:1px solid var(--line)}
.bill h2{margin:20px 0 0}
.bill-figures{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:32px 64px;margin-top:48px}
.bill-figure{display:flex;flex-direction:column;gap:14px;border-top:1px solid var(--ink);padding-top:18px;min-width:0}
.bill-figure strong{font-size:clamp(56px,7vw,100px);line-height:1;letter-spacing:-.075em;color:var(--orange);overflow-wrap:anywhere}
.bill-figure p{margin:0;max-width:44ch}
@media(max-width:640px){.bill-figures{grid-template-columns:1fr;margin-top:32px}.tokenmaxxing .section-head{flex-direction:column;align-items:flex-start}.model-highlights{grid-template-columns:1fr}.token-breakdown{gap:24px}.token-breakdown dd{font-size:20px}}

.cover{padding-top:46px}
.cover-heading{display:flex;justify-content:space-between;gap:30px;align-items:flex-end;margin-bottom:36px}
.cover-heading h1{margin:0;max-width:1100px;font-size:clamp(60px,7vw,104px)}
.cover-heading h1 span{display:block}
.cover-heading h1 span:last-child{font-family:Instrument,Georgia,serif;font-weight:400}
.cover-heading>.label{writing-mode:vertical-rl;white-space:nowrap;align-self:center}
.composition{background:var(--orange);position:relative;min-height:475px;padding:30px 44px;overflow:hidden}
.cover-top{display:flex;justify-content:space-between;position:relative;z-index:1}
.hero{position:relative;z-index:1;max-width:76%;padding:20px 0 30px}
.number{position:relative;width:max-content;max-width:100%;font-size:clamp(160px,22vw,340px);letter-spacing:-.095em;line-height:1.02;font-weight:800;color:var(--paper);white-space:nowrap}
.number.long{font-size:clamp(90px,16vw,248px)}
.hero .label{font-size:12px;margin:12px 0 0 10px}
.cover-top{position:relative;z-index:2;align-items:center}
.cover-top>span:last-child{background:var(--paper);border:1px solid var(--ink);padding:6px 10px;transform:rotate(3deg);box-shadow:3px 3px 0 var(--ink)}
.build-art{position:absolute;right:-40px;top:60px;width:38%;transform:rotate(8deg)}
.build-art svg{width:100%;height:auto}
.cover-bottom{width:58%;position:relative;z-index:1;display:flex;justify-content:space-between;gap:24px;border-top:1px solid var(--line);padding-top:18px}
.cover-bottom .label:last-child{text-align:right}
.stats-strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));padding:30px 0 46px;border-bottom:1px solid var(--ink);gap:24px}
.stat{padding-left:24px;border-left:1px solid var(--line)}
.stat:first-child{padding-left:0;border-left:0}
.value{display:block;font-size:38px;font-weight:700;letter-spacing:-.06em;line-height:1.2}
.value em{font-size:30px}
.stat .label{margin-top:10px}
.stat .small{font-size:10px;margin-top:5px}

.story-beat{position:relative;padding:72px 0}
.story-beat h2{margin:20px 0 34px}
.headliner{background:var(--ink);color:var(--paper);margin-top:30px;padding:56px;display:grid;grid-template-columns:1.15fr 1fr;gap:50px}
.headliner h2{font:clamp(60px,7vw,108px)/1 Instrument,Georgia,serif;margin-bottom:0;overflow-wrap:anywhere}
.model-name{display:flex;align-items:center;gap:.25em;min-width:0}
.model-name>span:last-child{min-width:0;overflow-wrap:anywhere}
.model-icon{width:.8em;height:.8em;display:inline-flex;flex-shrink:0}
.model-icon svg{width:100%;height:100%;display:block;fill:currentColor}
.headliner .artist-note{font-size:15px;margin-top:24px;color:#c4c8ba}
.model-list{align-self:center}
.model-row{display:grid;grid-template-columns:1fr auto;gap:8px 20px;margin-bottom:24px;font-size:14px}
.model-bar{grid-column:1/-1;background:#eeeadd26;height:6px}
.model-bar span{display:block;height:100%;background:var(--orange)}
.model-row:nth-child(2) .model-bar span{background:var(--acid)}
.model-row:nth-child(n+3) .model-bar span{background:var(--paper)}
.model-list .small{color:#c4c8ba}

.tracklist{list-style:none;padding:0;margin:0}
.tracklist li{display:grid;grid-template-columns:60px 1fr auto;gap:24px;padding:26px 8px;align-items:center;border-bottom:1px solid var(--line)}
.tracklist li:first-child{background:var(--orange);padding:32px 24px;border:0}
.track-number{font:italic 36px Instrument,Georgia,serif}
.tracklist strong{font-size:clamp(20px,3vw,42px);letter-spacing:-.045em;font-weight:400;overflow-wrap:anywhere}
.tracklist li>span:last-child{font:11px 'Courier New',monospace;white-space:nowrap}
.anthem-label{display:block;font:10px 'Courier New',monospace;letter-spacing:.08em;margin-bottom:8px}
.genre{padding:56px;background:var(--acid);overflow:hidden}
.genre h2{font:clamp(60px,9vw,130px)/1 Instrument,Georgia,serif;max-width:85%;position:relative;margin-bottom:0}
.genre:after{content:'✳';font:300px/1 Arial,sans-serif;position:absolute;right:-35px;bottom:-70px;opacity:.14}
.badges{display:flex;flex-wrap:wrap;gap:16px}
.persona{display:inline-block;padding:18px 24px;border:1px solid var(--ink);font:clamp(28px,4vw,52px)/1.1 Instrument,Georgia,serif;letter-spacing:-.025em}
.persona:nth-child(even){background:var(--ink);color:var(--paper)}
.evolution{padding:56px;background:var(--orange)}
.timeline{display:grid;grid-template-columns:repeat(3,1fr);list-style:none;gap:40px;padding:0;margin:45px 0 20px}
.timeline li{display:flex;flex-direction:column;border-top:1px solid var(--ink);padding-top:18px;gap:24px}
.era-date{font:12px 'Courier New',monospace;text-transform:uppercase}
.timeline strong{font:clamp(28px,3.5vw,50px)/1.05 Instrument,Georgia,serif;overflow-wrap:anywhere}
.models-tried{display:flex;align-items:center;gap:50px;border-bottom:1px solid var(--ink)}
.models-number{font-size:clamp(120px,18vw,260px);line-height:.9;font-weight:800;letter-spacing:-.09em;color:var(--orange)}
.models-tried h2{max-width:650px;margin:0}
.models-tried .small{max-width:560px;margin:20px 0 0}
.wildcard-section{padding:65px 56px;background:var(--ink);color:var(--paper)}
.wildcard-section .label{color:var(--acid)}
.wildcard{font:clamp(38px,5.7vw,86px)/1.05 Instrument,Georgia,serif;letter-spacing:-.03em;max-width:1100px;margin:34px 0 0}
.extras{padding:45px 0}
.extras h2{font:26px Instrument,Georgia,serif;margin-bottom:18px;letter-spacing:0}
.facts{display:flex;flex-wrap:wrap;gap:10px 30px;padding:0;list-style:none;font-size:13px}
.share-system{border-top:1px solid var(--ink);padding:58px 0 20px}
.share-system h3{font-size:clamp(60px,7vw,100px);max-width:850px;margin:20px 0 36px}
.share-layout{display:grid;grid-template-columns:1.1fr 1fr;gap:48px;align-items:center}
.card-preview{display:block;width:100%;height:auto}
.share-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}
.share-actions .share-x{background:var(--ink);color:var(--paper)}
.share-actions .share-x:hover{background:var(--orange);color:var(--ink)}
.share-url-label{display:block;margin-top:30px;font:10px 'Courier New',monospace;text-transform:uppercase}
.share-url{width:100%;padding:12px 0;border:0;border-bottom:1px solid var(--line);border-radius:0;background:transparent;color:var(--ink);font:12px 'Courier New',monospace}
.get-yours{margin-top:30px;font-size:13px}
.get-yours code{display:block;margin-top:6px;font-size:15px}

footer{display:flex;justify-content:space-between;align-items:flex-end;gap:30px;margin-top:70px;padding:30px 0;border-top:1px solid var(--ink);font-size:11px}
footer p{max-width:360px;margin:0;color:#555b50}
footer .brand{order:2;text-align:right;text-decoration:none;flex-shrink:0;font-size:24px;font-weight:800;letter-spacing:-1px}
footer .brand span{display:block;font:10px/1.8 'Courier New',monospace;letter-spacing:0}

@media(prefers-reduced-motion:no-preference){.motion-ready [data-reveal]{animation:reveal .75s cubic-bezier(.16,1,.3,1) backwards;animation-delay:calc(var(--i,0)*150ms)}
.motion-ready [data-beat] [data-reveal]{animation:none}
.motion-ready [data-beat].in-view [data-reveal]{animation:reveal .75s cubic-bezier(.16,1,.3,1) backwards;animation-delay:calc(var(--i,0)*150ms)}
.counting .final{opacity:0;animation:restore-number 0s 1.3s forwards}
.counter{position:absolute;inset:0;animation:hide-counter 0s 1.3s forwards}
.motion-ready .build-art{animation:build-in 1.4s cubic-bezier(.16,1,.3,1) both}
.motion-ready .sample-poster{animation:poster-in 1.1s cubic-bezier(.16,1,.3,1) both}
}

@keyframes reveal{from{opacity:0;translate:0 24px}
to{opacity:1;translate:0 0}
}
@keyframes build-in{from{transform:translate(15%,10%) rotate(-8deg)}
to{transform:translateX(0) rotate(-20deg)}
}
@keyframes poster-in{from{opacity:0;transform:translateY(40px) rotate(3deg)}
to{opacity:1;transform:translateY(0) rotate(-4deg)}
}
@keyframes restore-number{to{opacity:1}
}
@keyframes hide-counter{to{opacity:0}
}

@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}
*,*::before,*::after{animation:none!important;transition:none!important}
.counter{display:none}
.final{opacity:1!important}
}

@media(max-width:900px){.story{padding:0 24px}
nav{height:78px}
.nav-note span:last-child{display:none}
.landing{gap:30px;min-height:650px}
.landing h1{font-size:clamp(58px,8vw,90px)}
.landing-copy>p{font-size:15px}
.command{gap:12px;padding:15px}
.command code{font-size:12px}
.sample-poster{padding:22px}
.sample-meta{font-size:8px}
.sample-unit{font-size:9px}
.sample-bottom{font-size:10px}
.sample-art{top:31%}
.liner-notes{gap:24px}
.privacy{padding:36px;gap:35px}
.headliner{padding:36px;gap:30px}
.headliner h2{font-size:65px}
.composition{min-height:380px;padding:28px}
.build-art{top:75px;width:47%}
.hero .label{font-size:10px}
.genre,.evolution{padding:36px}
.wildcard-section{padding:45px 36px}
.share-layout{gap:28px}
.timeline{gap:24px}
.stats-strip{grid-template-columns:repeat(2,1fr)}
.stat:nth-child(odd){border-left:0;padding-left:0}
}

@media(max-width:600px){.story{padding:0 20px}
nav{height:72px}
nav a{font-size:19px}
.nav-note span{font-size:9px;letter-spacing:0}
.landing{display:flex;flex-direction:column;align-items:stretch;padding:42px 0 58px;gap:26px}
.landing .kicker{font-size:10px;margin-bottom:22px}
.landing h1{font-size:clamp(64px,16vw,96px);margin-bottom:24px}
.landing-copy>p{font-size:15px;max-width:340px;color:var(--ink)}
/* Keep the phone's introductory copy readable from the first frame. */
.motion-ready .landing-copy>p{animation:none}
.command{margin-top:24px;max-width:100%;padding:16px}
.command code{font-size:13px}
.command-note{font-size:10px}
.poster-wrap{margin:0 16px 0 7px;padding-top:20px}
.sample-poster{padding:24px;aspect-ratio:.94}
.sample-meta{font-size:8px}
.sample-poster h2{font-size:40px}
.sample-number{font-size:130px;margin-top:24px}
.sample-unit{margin-bottom:20px}
.sample-art{top:14%;width:34%;right:2%}
.sample-caption{font-size:8px}
.tape{gap:14px;flex-wrap:wrap;justify-content:flex-start}.agent-chip{font-size:11px;gap:7px}.agent-icon{width:34px;height:34px;padding:5px}.toolkit{align-items:flex-start;flex-direction:column;gap:14px}.toolkit>div{gap:14px}
.tape b{font-size:18px}
.intro{padding:60px 0}
.intro h2{font-size:45px}
.liner-notes{grid-template-columns:1fr;gap:28px;margin-top:36px}
.liner-note .label{margin-bottom:20px}
.liner-note p{max-width:none}
.privacy{grid-template-columns:1fr;gap:24px;padding:30px 24px}
.privacy h2{font-size:48px}
.privacy p:last-of-type{margin-bottom:0}
.cover{padding-top:34px}
.cover-heading{gap:8px;margin-bottom:24px}
.cover-heading h1{font-size:clamp(48px,12.4vw,70px)}
.cover-heading>.label{font-size:8px}
.composition{padding:22px;min-height:315px}
.cover-top .label{font-size:10px}
.hero{padding:34px 0 28px;max-width:100%}
.number{font-size:clamp(100px,38vw,205px);letter-spacing:-.09em}
.number.long{font-size:clamp(65px,24vw,140px)}
.hero .label{font-size:10px;margin-left:5px;margin-top:10px}
.build-art{right:-82px;top:73px;width:58%;opacity:.22}
.cover-bottom{width:100%;gap:15px;padding-top:16px}
.cover-bottom .label{font-size:10px;max-width:65%}
.cover-bottom .label:last-child{max-width:35%}
.stats-strip{padding:26px 0 34px;gap:24px 16px}
.stat{padding-left:16px}
.value{font-size:32px}
.value em{font-size:24px}
.stat .label{font-size:9px}
.stat .small{font-size:9px}
.story-beat{padding:48px 0}
.story-beat h2{font-size:49px;margin:18px 0 28px}
.headliner{display:block;padding:30px 24px;margin-top:24px}
.headliner h2{font-size:clamp(42px,17vw,64px);margin-bottom:20px}
.headliner .artist-note{font-size:13px}
.model-list{margin-top:36px}
.model-row{font-size:12px;margin-bottom:20px}
.section-head{display:block;margin-bottom:24px}
.section-head h2{font-size:48px}
.section-head .label{font-size:10px}
.tracklist li{grid-template-columns:28px 1fr;gap:8px 12px;padding:20px 0}
.tracklist li:first-child{padding:24px 16px}
.tracklist strong{font-size:25px}
.tracklist li>span:last-child{grid-column:2;font-size:10px}
.track-number{font-size:26px}
.genre{padding:32px 24px}
.genre h2{font-size:62px;max-width:100%;margin-bottom:0}
.genre:after{font-size:220px;bottom:-80px;right:-40px}
.persona{font-size:30px;padding:15px 18px}
.badges{gap:10px}
.evolution{padding:32px 24px}
.timeline{grid-template-columns:1fr;gap:30px;margin-top:36px}
.timeline li{gap:12px}
.timeline strong{font-size:40px}
.models-tried{gap:24px}
.models-number{font-size:120px}
.models-tried h2{font-size:36px;margin:0}
.wildcard-section{padding:36px 24px}
.wildcard{font-size:40px;margin-top:26px}
.extras{padding:32px 0}
.facts{font-size:12px;gap:10px 20px}
.share-system{padding-top:36px}
.share-system h3{font-size:58px;margin:20px 0 28px}
.share-layout{grid-template-columns:1fr;gap:26px}
.share-actions{gap:9px}
.download{font-size:12px;padding:13px 16px}
.get-yours code{font-size:14px}
footer{margin-top:45px;padding:26px 0;gap:20px}
footer p{font-size:10px;max-width:60%}
footer .brand{font-size:22px}
footer .brand span{font-size:8px}
}

`;
