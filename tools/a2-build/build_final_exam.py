# Genera content/a2/final-exam.json (sin respuestas) y content/a2/final-exam-key.json (la clave). Ejecutar desde la raíz del repo.
import json, random
units = json.load(open('content/a2/units.json'))
reading = {m['order']: m['practice']['reading'] for m in units['modules']}
# (id, section, unit, question, correct, [wrong...], why, extra)
Q = [
 ('vocab',1,'¿Cómo se dice «el fin de semana pasado»?','last weekend',['next weekend','this weekend','every weekend'],'Last + weekend habla del pasado: last weekend.',{}),
 ('vocab',1,'¿Cuál es el pasado del verbo «go»?','went',['goed','gone','going'],'Go es irregular: go → went.',{}),
 ('vocab',2,'Antes de un viaje empacas la ropa en la…','suitcase',['ticket','airport','room'],'Suitcase es la maleta.',{}),
 ('vocab',3,'Pagas en una tienda y te dan un papel con lo que compraste. ¿Cómo se llama?','receipt',['discount','size','cash'],'Receipt es el recibo.',{}),
 ('vocab',4,'¿Cómo se dice «dolor de garganta»?','sore throat',['headache','stomachache','fever'],'Sore throat es dolor de garganta.',{}),
 ('vocab',5,'En el trabajo, ¿cómo se dice «fecha límite»?','deadline',['meeting','boss','project'],'Deadline es la fecha límite de una tarea.',{}),
 ('vocab',6,'¿Cómo se dice «juego de mesa»?','board game',['free time','hobby','concert'],'Board game es juego de mesa.',{}),
 ('vocab',7,'Terminaste la universidad y haces una fiesta. ¿Qué celebras?','a graduation',['a wedding','a birthday','an invitation'],'Graduation es la graduación.',{}),
 ('vocab',8,'Tu vuelo sale dos horas tarde. ¿Cómo está el vuelo?','delayed',['crowded','lost','sunny'],'Delayed significa retrasado.',{}),
 ('grammar',1,'___ you go to the party last Saturday?','Did',['Do','Were','Was'],'Pregunta en pasado simple con un verbo de acción: Did + sujeto + verbo base.',{}),
 ('grammar',2,'We ___ going to travel by bus.','are',['is','am','be'],'Con we, el plan con going to lleva are.',{}),
 ('grammar',3,'We don\'t have ___ milk.','any',['some','a','an'],'En frases negativas se usa any: We don\'t have any milk.',{}),
 ('grammar',3,'The market is ___ than the supermarket.','cheaper',['cheap','cheapest','more cheap'],'Adjetivo corto + -er + than: cheaper than.',{}),
 ('grammar',4,'You have a fever. You ___ stay in bed.','should',['shouldn\'t','don\'t have to','mustn\'t'],'Para dar un consejo se usa should.',{}),
 ('grammar',5,'I ___ studying when you called.','was',['am','were','did'],'Pasado continuo con I: was + verbo en -ing.',{}),
 ('grammar',6,'___ you ever been to a concert?','Have',['Did','Do','Are'],'Experiencias sin fecha: Have you ever + participio.',{}),
 ('grammar',7,'Don\'t worry, I ___ carry your bag.','will',['am','going','do'],'Para ofrecer ayuda en el momento se usa will.',{}),
 ('grammar',8,'This coffee is ___ hot. I can\'t drink it.','too',['enough','much','most'],'Too + adjetivo dice que es demasiado: too hot.',{}),
 ('listening',2,'Escucha. ¿Qué te preguntan?','Cuánto tiempo te vas a quedar',['Cuándo te vas','Cómo vas a viajar','Cuánto cuesta el hotel'],'How long are you going to stay? pregunta cuánto tiempo.',{'audio':'How long are you going to stay?'}),
 ('listening',3,'Escucha. ¿Qué pregunta la persona?','Si tienes huevos',['Cuántos huevos quieres','Cuánto cuestan los huevos','Si quieres leche'],'Do you have any eggs? pregunta si tienes huevos.',{'audio':'Do you have any eggs?'}),
 ('listening',4,'Escucha. ¿Qué tiene que hacer mañana?','Ver al médico',['Ir a la farmacia','Quedarse en casa','Ir a trabajar'],'I have to see the doctor tomorrow: tiene que ver al médico.',{'audio':'I have to see the doctor tomorrow.'}),
 ('listening',5,'Escucha. ¿Qué estaba haciendo cuando lo llamaste?','Estaba estudiando',['Estaba durmiendo','Estaba trabajando','Estaba comiendo'],'I was studying when you called: estaba estudiando.',{'audio':'I was studying when you called.'}),
 ('listening',6,'Escucha. ¿Qué dicen sobre acampar?','Nunca han ido a acampar',['Acampan todos los meses','Van a acampar mañana','No les gusta la montaña'],'We\'ve never been camping: nunca han ido a acampar.',{'audio':'We\'ve never been camping.'}),
 ('listening',7,'Escucha. ¿Qué cree la persona que va a pasar mañana?','Que va a llover',['Que va a hacer sol','Que va a hacer frío','Que va a nevar'],'I think it will rain tomorrow: cree que va a llover.',{'audio':'I think it will rain tomorrow.'}),
 ('reading',4,'¿Qué le dijo el médico a Tomás?','Que tenía gripa',['Que podía ir a trabajar','Que debía tomar café','Que tenía dolor de estómago'],'The doctor said he had the flu.',{'passage':'flu'}),
 ('reading',4,'¿Cada cuánto tiene que tomar una pastilla?','Cada ocho horas',['Una vez al día','Cada tres días','Solo con el café'],'He has to take one pill every eight hours.',{'passage':'flu'}),
 ('reading',4,'¿Cuándo tiene que volver Tomás al trabajo?','El viernes',['El lunes','Mañana','En tres semanas'],'Tomás doesn\'t have to go back to work until Friday.',{'passage':'flu'}),
 ('reading',8,'¿Cómo fue el viaje en bus a San Agustín?','Demasiado largo, pero con vistas increíbles',['Corto y aburrido','Rápido y barato','Lleno de gente y sin vistas'],'The bus trip was too long… but the views were amazing.',{'passage':'trip'}),
 ('reading',8,'¿Por qué se quedaron en el hotel el primer día?','Porque estaba lloviendo',['Porque estaban cansadas','Porque no tenían dinero','Porque el parque estaba cerrado'],'When we arrived, it was raining, so we stayed at the hotel.',{'passage':'trip'}),
 ('reading',8,'¿Qué no pudieron hacer?','Montar a caballo',['Visitar el parque arqueológico','Comprar recuerdos','Jugar cartas'],'We didn\'t have enough money for a horse ride.',{'passage':'trip'}),
]
rng = random.Random(2026_12_18)
questions, key, why = [], [], {}
for n, (section, unit, text, correct, wrong, reason, extra) in enumerate(Q, 1):
    qid = f'q{n:02d}'
    pos = n % 4 if n % 3 else (n + 2) % 4
    opts = wrong[:]; rng.shuffle(opts); opts.insert(pos, correct)
    q = {'id': qid, 'section': section, 'unit': unit, 'question': text, 'options': opts}
    if 'audio' in extra: q['audio'] = extra['audio']; q['unit_audio'] = unit
    if 'passage' in extra: q['passage'] = extra['passage']
    questions.append(q); key.append(pos); why[qid] = reason
exam = {
 'level': 'A2', 'title': 'Examen final de A2', 'pass_score': 70, 'cooldown_minutes': 15,
 'intro': '30 preguntas de las Unidades 1 a 8: vocabulario, gramática, escucha y lectura. Con 70% o más apruebas A2 y pasas a B1.',
 'sections': {'vocab': 'Vocabulario', 'grammar': 'Gramática', 'listening': 'Escucha', 'reading': 'Lectura'},
 'passages': {
   'flu': {'unit': 4, 'title': reading[4]['title'], 'text': reading[4]['text']},
   'trip': {'unit': 8, 'title': reading[8]['title'], 'text': reading[8]['text']},
 },
 'questions': questions,
 'note': 'Sin respuestas: la clave vive en content/a2/final-exam-key.json, en la migración 20261218000100 y en las pruebas. Los textos de escucha y lectura son los de las unidades A2 (su audio sale con la tanda de las Unidades 3 a 8).',
}
json.dump(exam, open('content/a2/final-exam.json', 'w'), ensure_ascii=False, indent=2); open('content/a2/final-exam.json','a').write('\n')
json.dump({'note': 'Clave del Examen final de A2. NO se importa desde src/ (no llega al navegador): vive en la migración 20261218000100 y en las pruebas.', 'key': key, 'why': why}, open('content/a2/final-exam-key.json', 'w'), ensure_ascii=False, indent=2); open('content/a2/final-exam-key.json','a').write('\n')
from collections import Counter; print(key, Counter(key))
for q,k in zip(questions,key): print(q['id'], q['options'][k], '|', q['options'])
