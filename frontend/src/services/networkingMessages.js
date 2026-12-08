import {MESSAGE_TYPES} from './networkingAssistant.js'
const templates={
 en:{formal:'Dear',friendly:'Hi',generic:'Hello',closing:'Kind regards',warm:'Best wishes',intro:'My name is',org:'I am interested in',extra:'I would appreciate any guidance you can share. Thank you for your time.',asks:['I would like to introduce myself and connect with you professionally.','Could you share any information about internship opportunities?','Would you be comfortable considering a referral if my background is relevant?','Could you share information about scholarship opportunities and application requirements?','Could you share some advice on developing my career?','I would like to follow up on my previous message.']},
 pt:{formal:'Olá',friendly:'Olá',generic:'Olá',closing:'Com os melhores cumprimentos',warm:'Cumprimentos',intro:'O meu nome é',org:'Tenho interesse em',extra:'Agradeço qualquer orientação que possa partilhar. Obrigado pelo seu tempo.',asks:['Gostaria de me apresentar e estabelecer um contacto profissional.','Poderia partilhar informações sobre oportunidades de estágio?','Estaria disponível para considerar uma recomendação, caso o meu perfil seja relevante?','Poderia partilhar informações sobre bolsas e requisitos de candidatura?','Poderia partilhar alguns conselhos para o meu percurso profissional?','Gostaria de dar seguimento à minha mensagem anterior.']},
 zh:{formal:'您好',friendly:'你好',generic:'您好',closing:'此致敬礼',warm:'祝好',intro:'我的名字是',org:'我对以下机构感兴趣：',extra:'感谢您抽出时间，期待您的建议。',asks:['我希望向您介绍自己，并建立职业联系。','请问您能分享有关实习机会的信息吗？','如果我的背景符合要求，您是否愿意考虑推荐我？','请问您能分享奖学金机会及申请要求吗？','请问您能提供一些职业发展建议吗？','我想跟进之前发送的消息。']}
}
export function generateNetworkingMessage(input){
 const fail=()=>({message:null,error:'Enter valid message settings and your name.'})
 if(!input||!Object.hasOwn(templates,input.language)||!['formal','friendly'].includes(input.tone)||!['short','detailed'].includes(input.length))return fail()
 const index=MESSAGE_TYPES.findIndex(v=>v.id===input.type);if(index<0)return fail()
 const values={};for(const [key,max] of [['sender',160],['recipient',160],['organization',160],['context',2000]]){const v=input[key]??'';if(typeof v!=='string'||v.length>max||[...v].some(ch=>/\p{Cf}/u.test(ch)||(ch.codePointAt(0)<32&&!(key==='context'&&['\n','\t'].includes(ch)))))return fail();values[key]=v.trim()}
 if(!values.sender)return fail()
 const t=templates[input.language], zh=input.language==='zh';const greeting=values.recipient?(zh?values.recipient+'，'+(input.tone==='formal'?t.formal:t.friendly):(input.tone==='formal'?t.formal:t.friendly)+' '+values.recipient):t.generic
 const parts=[greeting+(zh?'！':','),t.intro+(zh?'':' ')+values.sender+(zh?'。':'.'),values.organization?t.org+(zh?'':' ')+values.organization+(zh?'。':'.'):'',values.context,t.asks[index],input.length==='detailed'?t.extra:'',(input.tone==='formal'?t.closing:t.warm)+'\n'+values.sender];return {message:parts.filter(Boolean).join('\n\n'),error:null}
}
