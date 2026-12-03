import { SERIF_FONT } from './font.js';
export const css = `
@font-face{font-family:Instrument;src:url(data:font/woff2;base64,${SERIF_FONT}) format('woff2');font-display:swap}

*{box-sizing:border-box}
body{margin:0;background:#0b0b0f;color:#f0eee6;font:16px/1.5 Inter,Arial,sans-serif}
a{color:inherit}
main{position:relative;overflow:hidden;isolation:isolate;min-height:100vh;padding:40px max(5vw,24px) 32px}
.glows{position:absolute;z-index:-2;inset:-15%;pointer-events:none;background:radial-gradient(ellipse at 22% 50%,#aa8bff18,transparent 52%),radial-gradient(ellipse at 90% 10%,#9c6dff35,transparent 50%),radial-gradient(ellipse at 75% 85%,#aa8bff14,transparent 40%)}
.grain{position:absolute;z-index:-1;inset:0;pointer-events:none;opacity:.1;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='70' height='70'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.4'/%3E%3C/svg%3E")}

nav{display:flex;justify-content:space-between;gap:20px;font-size:12px;letter-spacing:.18em;text-transform:uppercase}
nav a{text-decoration:none;font-weight:700}
nav span{color:#a4a29d}
h1{font:clamp(58px,7vw,114px)/.88 Instrument,Georgia,serif;letter-spacing:-.025em;font-weight:400;max-width:1200px;margin:48px 0 18px}
h1 span{display:block}
.eyebrow,.label{font-size:11px;text-transform:uppercase;letter-spacing:.22em;color:#aaa8a4}
.eyebrow{margin-bottom:0}
.story{position:relative;max-width:1440px;margin:0 auto}
.composition{position:relative;min-height:590px;margin-top:20px}
.record{position:absolute;width:48%;max-width:600px;left:-3%;top:-5px;opacity:.65;pointer-events:none}
.record svg{width:100%;height:auto}
.hero{position:relative;padding-top:20px;max-width:60%}
.number{font-size:clamp(140px,23vw,360px);font-weight:800;letter-spacing:-.09em;line-height:1.1;color:#e4ffbc;transform:rotate(-4deg);white-space:nowrap;position:relative;width:max-content;max-width:100%}
.number.long{font-size:clamp(110px,17vw,230px)}
.hero .label{margin-left:20px;margin-top:18px}
.persona{display:table;font:17px Inter,Arial,sans-serif;letter-spacing:.06em;margin:28px 0 0 20px;padding:10px 24px;border:1px solid #aa8bff;background:#17151f;border-radius:50px;transform:rotate(-5deg);position:relative;z-index:2}
.stat{position:absolute;max-width:34%}
.value{display:block;font-weight:700;letter-spacing:-.05em;font-size:clamp(36px,5vw,76px);line-height:1.1}
.stat .label{display:block;margin-top:14px}
.sessions{left:80%;top:20px;transform:rotate(3deg)}
.sessions .value{font-size:clamp(54px,7vw,108px)}
.tokens{left:79%;top:245px}
.streak{left:58%;top:270px;transform:rotate(-3deg)}
.streak .value{color:#f0eee6}
.streak em{font:36px Instrument,Georgia,serif;letter-spacing:0;color:#f0eee6}
.month{left:72%;top:450px}
.month .value{font:clamp(36px,5vw,64px) Instrument,Georgia,serif}
.artist{left:56%;top:100px}
.artist .value{font-size:clamp(24px,2.8vw,40px);letter-spacing:-.035em;margin-top:12px}
.category{position:absolute;left:78%;top:405px}
.small{font-size:11px;color:#aaa8a4;margin-top:7px}
.projects{font-size:13px;color:#aaa8a4}
.extras{position:relative;padding:48px 0 16px;border-top:1px solid #ffffff18;max-width:1000px}
.extras h2{font:32px Instrument,Georgia,serif}
.facts{display:flex;flex-wrap:wrap;gap:10px 36px;padding:0;list-style:none;color:#bcbab4}
.download{display:inline-block;padding:12px 22px;border:1px solid #aa8bff70;border-radius:50px;color:#f0eee6;text-decoration:none}
.card-preview{display:block;width:100%;height:auto;margin-top:24px;border-radius:8px}
.landing{padding:30px 0 100px}
.landing h1{font-size:clamp(64px,9vw,140px);max-width:1000px}
.landing p{max-width:540px;color:#bcbab4;font-size:18px}
.command{display:inline-flex;align-items:center;gap:24px;margin:24px 0;padding:15px 24px;border:1px solid #ffffff30;border-radius:40px;color:#f0eee6;font-size:20px}
.command button{font:inherit;font-size:13px;cursor:pointer;border:1px solid #aa8bff;background:#17151f;color:#f0eee6;border-radius:30px;padding:8px 14px}
.command button[hidden]{display:none}
.landing-ring{position:absolute;width:550px;height:550px;border:1px solid #aa8bff40;border-radius:50%;right:-100px;top:100px;z-index:-1}
footer{position:relative;display:flex;justify-content:space-between;align-items:flex-end;gap:40px;margin-top:48px;padding-top:24px;border-top:1px solid #ffffff15;color:#aaa8a4;font-size:12px}
footer .brand{order:2;flex-shrink:0;text-decoration:none;text-align:right;opacity:.6;color:#f0eee6;font-size:16px;font-weight:700}
footer .brand span{display:block;font-size:12px;font-weight:400}
footer p{max-width:480px;margin:0}

@media(prefers-reduced-motion:no-preference){.glows{animation:drift 16s ease-in-out infinite alternate}
.motion-ready [data-reveal]{animation:reveal .65s cubic-bezier(.16,1,.3,1) backwards;animation-delay:calc(var(--i,0)*150ms)}
.counting .final{opacity:0;animation:restore-number 0s 1.3s forwards}
.counter{position:absolute;inset:0;animation:hide-counter 0s 1.3s forwards}
}

@keyframes drift{from{transform:translate(-2%,-1%) scale(1)}
to{transform:translate(3%,2%) scale(1.08)}
}
@keyframes reveal{from{opacity:0;translate:0 18px}
to{opacity:1;translate:0 0}
}
@keyframes restore-number{to{opacity:1}
}
@keyframes hide-counter{to{opacity:0}
}

@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}
.counter{display:none}
.final{opacity:1!important}
}

@media(max-width:1000px){main{padding:26px 22px}
nav{font-size:10px;letter-spacing:.1em}
h1{margin-top:42px}
.composition{min-height:900px}
.record{max-width:none;width:clamp(280px,88vw,360px);left:-20px;top:10px}
.hero{max-width:90%}
.number{font-size:clamp(130px,42vw,210px)}
.number.long{font-size:clamp(90px,29vw,160px)}
.hero .label{margin-left:40px;font-size:9px}
.persona{position:absolute;top:calc(clamp(280px,88vw,360px) - 34px);left:40px;font-size:14px;margin:0;padding:9px 20px}
.stat{max-width:48%}
.sessions{left:60%;top:400px;max-width:40%}
.sessions .value{font-size:clamp(40px,13vw,64px)}
.tokens{left:54%;top:550px}
.tokens .value{font-size:clamp(34px,12vw,64px)}
.streak{left:5%;top:420px}
.streak .value{font-size:58px}
.streak em{font-size:28px}
.month{left:4%;top:650px}
.month .value{font-size:42px}
.artist{left:20%;top:720px;max-width:75%}
.artist .value{font-size:26px}
.category{left:5%;top:820px;font-size:10px}
.label{font-size:9px;letter-spacing:.18em}
.extras{padding-top:24px}
.facts{font-size:13px}
.landing{padding-bottom:30px}
.command{max-width:100%;gap:12px;font-size:16px;flex-wrap:wrap}
.landing-ring{opacity:.5}
footer{gap:16px;align-items:flex-start}
footer p{max-width:58%;font-size:10px}
footer .brand{font-size:14px}
}

`;
