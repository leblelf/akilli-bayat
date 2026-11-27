import { ApiError } from '../utils/api-error.js';

// Both existing single-question surveys and the mobile multi-question schema.
export function surveyQuestions(survey) {
  const d=survey.details||{};
  const source=Array.isArray(d.questions)?d.questions:d.question&&Array.isArray(d.options)?[{id:'question',title:d.question,options:d.options}]:[];
  return source.map(q=>({id:String(q.id||''),title:String(q.title||''),type:q.type||'single',min:q.min??1,max:q.max??5,options:Array.isArray(q.options)?q.options.filter(x=>typeof x==='string'):[]}));
}
function validQuestion(q){return q.id&&q.title&&['single','multiple','rating','text'].includes(q.type)&&(['single','multiple'].includes(q.type)?q.options.length>=2&&q.options.length<=20&&new Set(q.options).size===q.options.length:q.type==='rating'?Number.isInteger(q.min)&&Number.isInteger(q.max)&&q.min>=0&&q.max>q.min&&q.max<=10:true);}
function validAnswer(q,value){if(q.type==='text')return typeof value==='string'&&value.trim().length>0&&value.length<=1000;if(q.type==='rating')return Number.isInteger(value)&&value>=q.min&&value<=q.max;if(q.type==='multiple')return Array.isArray(value)&&value.length>0&&new Set(value).size===value.length&&value.every(v=>typeof v==='string'&&q.options.includes(v));return typeof value==='string'&&q.options.includes(value);}
export function validatedSurveyAnswers(survey,answers) {
  const questions=surveyQuestions(survey);
  if(!questions.length||questions.some(q=>!validQuestion(q))||new Set(questions.map(q=>q.id)).size!==questions.length)
    throw new ApiError(409,'Anket soruları henüz uygun biçimde yayınlanmadı.','SURVEY_NOT_READY');
  if(answers.length!==questions.length||new Set(answers.map(a=>a.questionId)).size!==questions.length||
    questions.some(q=>!answers.some(a=>a.questionId===q.id&&validAnswer(q,a.value))))
    throw new ApiError(400,'Her soruyu belirtilen seçim, puan veya metin türüne uygun yanıtlayın.','INVALID_SURVEY_ANSWER');
  return questions.map(q=>({questionId:q.id,value:answers.find(a=>a.questionId===q.id).value}));
}
export function createSurveySummary(survey) {
  return surveyQuestions(survey).map(q=>({...q,answeredCount:0,invalidCount:0,average:null,totalScore:0,options:[...new Set(q.type==='rating'?Array.from({length:Math.max(0,Math.min(11,q.max-q.min+1))},(_,i)=>String(i+q.min)):q.options)].map(label=>({label,count:0,percentage:0}))}));
}
export function countSurveyResponse(summary,response) {
  for(const q of summary){const answers=response.answers.filter(a=>a.questionId===q.id),value=answers[0]?.value;
    if(answers.length===1&&validAnswer({...q,options:q.options.map(o=>o.label)},value)){q.answeredCount++;if(q.type==='rating')q.totalScore+=value;for(const option of q.options)if(Array.isArray(value)?value.includes(option.label):String(value)===option.label)option.count++;}else q.invalidCount++;
  }
}
export function finishSurveySummary(summary) {
  for(const q of summary){if(q.type==='rating'&&q.answeredCount)q.average=Math.round(q.totalScore/q.answeredCount*100)/100;delete q.totalScore;for(const option of q.options)option.percentage=q.answeredCount?Math.round(option.count/q.answeredCount*10000)/100:0;}
  return summary;
}
