/* ShadowLoop - small offline dictionary for the most common English words.
   Format per line: word | part of speech | meaning | example sentence
   Anything not in this list is reported as not in the offline dictionary. */
(function () {
  "use strict";

  var RAW = `
the|article|used before a noun to point to a known thing|Please close the door.
a|article|one, but not a particular one|I need a pen.
an|article|the same as "a", used before a vowel sound|She ate an apple.
and|conjunction|joins two words or ideas|I like tea and coffee.
but|conjunction|shows a difference or a turn|It is small but strong.
or|conjunction|shows a choice|Tea or coffee?
so|conjunction|for that reason|It was late, so we went home.
because|conjunction|gives the reason for something|I stayed home because I was tired.
if|conjunction|says what must happen first|If it rains, we stay inside.
when|adverb|at the time that something happens|Call me when you arrive.
while|conjunction|during the time that|She read while he cooked.
after|preposition|later than|We eat after the lesson.
before|preposition|earlier than|Wash your hands before dinner.
until|preposition|up to that time|Wait until I come back.
in|preposition|inside something|The keys are in my bag.
on|preposition|touching the top of something|The book is on the table.
at|preposition|at a place or a time|I am at home.
to|preposition|towards a place or a person|I walk to school.
from|preposition|the place something starts|She comes from Morocco.
with|preposition|together, or using|Come with me.
without|preposition|not having something|He left without his coat.
for|preposition|meant to be given to, or for a length of time|This is for you.
of|preposition|belongs to or is part of|The door of the car is open.
about|preposition|on the subject of|We talked about the film.
between|preposition|in the space in the middle of two things|The shop is between the bank and the school.
through|preposition|from one side to the other|We walked through the park.
under|preposition|below something|The cat is under the chair.
over|preposition|above, or across|A plane flew over the town.
behind|preposition|at the back of|He stood behind me.
near|preposition|close to|There is a shop near my house.
into|preposition|moving to the inside of|She walked into the room.
I|pronoun|the person speaking|I am a teacher.
you|pronoun|the person spoken to|You are early today.
he|pronoun|a male person already mentioned|He is my brother.
she|pronoun|a female person already mentioned|She works at the hospital.
it|pronoun|a thing already mentioned|It is very cold today.
we|pronoun|the speaker and others|We live in Meknes.
they|pronoun|other people or things|They are waiting outside.
me|pronoun|the speaker, as an object|Give the book to me.
him|pronoun|a male person, as an object|I saw him yesterday.
her|pronoun|a female person, as an object|I called her twice.
us|pronoun|the speaker and others, as an object|Come with us.
them|pronoun|other people, as an object|I told them the news.
my|determiner|belonging to the speaker|This is my coat.
your|determiner|belonging to the person spoken to|Is this your pen?
his|determiner|belonging to a male person|His car is red.
its|determiner|belonging to a thing|The dog wagged its tail.
our|determiner|belonging to us|Our class starts at nine.
their|determiner|belonging to them|Their house is big.
this|determiner|the thing here, near you|This is my seat.
that|determiner|the thing there, or already mentioned|That house is old.
these|determiner|the things here|These shoes are new.
those|determiner|the things there|Those birds are loud.
who|pronoun|which person|Who is at the door?
what|pronoun|which thing|What is your name?
where|adverb|in which place|Where do you live?
why|adverb|for which reason|Why are you late?
how|adverb|in which way|How do you make tea?
which|pronoun|one of a group|Which colour do you want?
not|adverb|makes a verb negative|I do not know.
no|determiner|not any, or the opposite of yes|There is no milk left.
yes|adverb|used to agree|Yes, I can come.
very|adverb|to a great degree|The water is very hot.
too|adverb|more than is wanted, or also|It is too hot today.
also|adverb|as well|She also speaks French.
only|adverb|no more than that|I have only one brother.
just|adverb|a moment ago, or only|I just finished.
still|adverb|continuing until now|He is still sleeping.
already|adverb|before now|I have already eaten.
again|adverb|one more time|Say that again, please.
always|adverb|every time|She always arrives early.
never|adverb|not at any time|I never drink coffee.
often|adverb|many times|We often walk here.
sometimes|adverb|on some occasions|Sometimes I study at night.
usually|adverb|most of the time|I usually take the bus.
soon|adverb|in a short time|The film starts soon.
now|adverb|at this moment|I am busy now.
then|adverb|at that time, or next|We ate, then we left.
today|noun|this day|Today is Monday.
tomorrow|noun|the day after today|See you tomorrow.
yesterday|noun|the day before today|I saw him yesterday.
here|adverb|in this place|Sit here, please.
there|adverb|in that place|Put the bag there.
up|adverb|towards a higher place|Look up at the sky.
down|adverb|towards a lower place|Sit down, please.
out|adverb|away from the inside|He walked out.
back|adverb|towards where you were|Come back in ten minutes.
away|adverb|to another place, not here|She went away for a week.
together|adverb|with each other|We study together.
alone|adverb|with no one else|He lives alone.
well|adverb|in a good way|She sings well.
much|determiner|a large amount|I do not have much time.
many|determiner|a large number|Many students were absent.
more|determiner|a larger amount|I need more water.
most|determiner|the largest part|Most people agree.
some|determiner|an amount that is not stated|Give me some bread.
any|determiner|one or some, in questions and negatives|Do you have any money?
all|determiner|every part|All the seats are taken.
every|determiner|each one of a group|Every child got a book.
each|determiner|one by one|Each student has a card.
both|determiner|the two together|Both answers are right.
few|determiner|a small number|Few people came.
other|adjective|different from the one mentioned|Try the other door.
another|determiner|one more|Have another biscuit.
same|adjective|not different|We take the same bus.
be|verb|to exist or to have a quality|Be careful.
am|verb|form of "be" with I|I am ready.
is|verb|form of "be" with he, she, it|She is a nurse.
are|verb|form of "be" with you, we, they|They are at school.
was|verb|past of "is"|It was cold last night.
were|verb|past of "are"|We were late.
have|verb|to own or hold|I have two sisters.
has|verb|form of "have" with he, she, it|She has a new phone.
had|verb|past of "have"|We had a long walk.
do|verb|to perform an action|Do your homework.
does|verb|form of "do" with he, she, it|He does his work well.
did|verb|past of "do"|I did it yesterday.
can|verb|to be able to|I can swim.
could|verb|past of "can", or a polite request|Could you help me?
will|verb|used for the future|I will call you tonight.
would|verb|used for a polite offer or an imagined case|Would you like tea?
should|verb|used for advice|You should rest.
must|verb|used for something necessary|You must wear a seatbelt.
may|verb|used for permission or possibility|May I come in?
might|verb|used for a possibility|It might rain later.
say|verb|to speak words|Say your name, please.
said|verb|past of "say"|He said hello.
tell|verb|to give information to someone|Tell me the truth.
speak|verb|to talk|She speaks three languages.
talk|verb|to have a conversation|We talked for an hour.
ask|verb|to put a question|Ask the teacher.
answer|verb|to reply|Answer the question.
listen|verb|to pay attention to sound|Listen to the recording.
hear|verb|to notice a sound|I can hear the train.
read|verb|to look at words and understand them|Read this page aloud.
write|verb|to put words on paper or a screen|Write your name here.
learn|verb|to gain knowledge or skill|Children learn fast.
study|verb|to spend time learning|I study every evening.
teach|verb|to help someone learn|She teaches English.
know|verb|to have information in your mind|I know the answer.
think|verb|to use your mind|I think it is a good idea.
understand|verb|to know what something means|I understand the rule now.
remember|verb|to keep something in your mind|I remember your face.
forget|verb|to lose something from your mind|Do not forget your keys.
see|verb|to notice with your eyes|I see the bus.
look|verb|to turn your eyes towards something|Look at the board.
watch|verb|to look at something for a time|We watch a film on Fridays.
show|verb|to let someone see|Show me your notebook.
go|verb|to move to another place|We go to school by bus.
come|verb|to move towards a place|Come here for a second.
walk|verb|to move on your feet|I walk to work.
run|verb|to move fast on your feet|He runs every morning.
drive|verb|to make a car move|She drives to work.
travel|verb|to go from one place to another|We travel in summer.
arrive|verb|to reach a place|We arrive at nine.
leave|verb|to go away from a place|The train leaves at six.
return|verb|to come or go back|He returns on Sunday.
stay|verb|to remain in a place|We stay at home on Sundays.
wait|verb|to stay until something happens|Wait for me here.
sit|verb|to rest on a chair or the floor|Sit next to me.
stand|verb|to be on your feet|Stand in a line, please.
open|verb|to move something so it is not closed|Open the window.
close|verb|to shut something|Close the door quietly.
start|verb|to begin|The lesson starts at eight.
begin|verb|to start|Let us begin with a song.
finish|verb|to end|I finish work at five.
stop|verb|to end movement or action|The bus stopped.
continue|verb|to keep going|Continue reading, please.
help|verb|to make something easier for someone|Can you help me?
try|verb|to make an effort|Try again, slowly.
use|verb|to do something with a thing|Use a pencil, not a pen.
make|verb|to create something|She makes bread at home.
build|verb|to make something from parts|They build houses.
create|verb|to make something new|Create a short story.
work|verb|to do a job|He works in a bank.
play|verb|to do something for fun|The children play outside.
need|verb|to require something|I need a glass of water.
want|verb|to wish for something|I want to learn faster.
like|verb|to enjoy something|I like this song.
love|verb|to like very much|They love their garden.
hate|verb|to dislike very much|I hate being late.
prefer|verb|to like one thing more|I prefer tea to coffee.
choose|verb|to pick one of several|Choose a partner.
give|verb|to hand something to someone|Give me the paper.
take|verb|to get something into your hands|Take this umbrella.
bring|verb|to carry something here|Bring your book tomorrow.
carry|verb|to hold and move something|She carries a heavy bag.
put|verb|to place something somewhere|Put the milk in the fridge.
get|verb|to receive or obtain|I got your message.
find|verb|to discover something|I found my keys.
lose|verb|to not be able to find|Do not lose the ticket.
buy|verb|to get something with money|We buy fruit at the market.
sell|verb|to give something for money|They sell bread here.
pay|verb|to give money for something|I paid for the coffee.
cost|verb|to have a price|How much does it cost?
spend|verb|to use money or time|We spent two hours there.
save|verb|to keep for later, or to rescue|Save some money each month.
send|verb|to make something go somewhere|Send me the file.
receive|verb|to get something sent|I received your letter.
call|verb|to phone someone, or to name|Call me tonight.
meet|verb|to come together with someone|Let us meet at noon.
visit|verb|to go to see a person or place|We visit my family on Fridays.
live|verb|to have your home somewhere|They live in Fes.
eat|verb|to put food in your mouth|We eat dinner at eight.
drink|verb|to take liquid into your mouth|Drink plenty of water.
sleep|verb|to rest with your eyes closed|I sleep seven hours.
wake|verb|to stop sleeping|I wake at six.
wash|verb|to clean with water|Wash your hands.
clean|verb|to remove dirt|Clean the table, please.
cook|verb|to make food hot and ready|My mother cooks well.
cut|verb|to divide with a knife|Cut the bread, please.
break|verb|to make something separate into pieces|Be careful not to break it.
fix|verb|to repair something|Can you fix my phone?
change|verb|to make different|Change the speed.
turn|verb|to move round, or to become|Turn left at the corner.
move|verb|to go to another position|Move your chair closer.
push|verb|to press something away from you|Push the door.
pull|verb|to bring something towards you|Pull the handle.
hold|verb|to keep in your hands|Hold this for a moment.
keep|verb|to continue to have|Keep the receipt.
let|verb|to allow|Let me try.
allow|verb|to give permission|Smoking is not allowed.
seem|verb|to appear to be|You seem tired.
feel|verb|to have a feeling or a touch sense|I feel much better.
become|verb|to start to be|He became a teacher.
happen|verb|to take place|What happened here?
belong|verb|to be owned by, or to fit in|This book belongs to me.
mean|verb|to have a meaning|What does this word mean?
explain|verb|to make something clear|Explain it again, please.
describe|verb|to say what something is like|Describe your house.
decide|verb|to make a choice|We decided to stay.
plan|verb|to think about what you will do|We plan to travel in May.
hope|verb|to want something to happen|I hope you feel better.
believe|verb|to think something is true|I believe you.
agree|verb|to have the same opinion|I agree with you.
repeat|verb|to say or do again|Repeat after me.
practise|verb|to do something often to get better|Practise every day.
improve|verb|to get better|Your accent is improving.
house|noun|a building where people live|Their house has a small garden.
home|noun|the place where you live|I go home at six.
room|noun|a space inside a building with walls|My room is upstairs.
door|noun|the part you open to enter|Please close the door.
window|noun|glass in a wall that lets light in|Open the window, it is hot.
table|noun|furniture with a flat top and legs|The keys are on the table.
chair|noun|a seat for one person|Pull up a chair.
bed|noun|furniture you sleep on|The bed is very soft.
kitchen|noun|the room where you cook|She is in the kitchen.
school|noun|a place where children learn|School starts at eight.
class|noun|a group of students, or a lesson|Our class has twenty pupils.
teacher|noun|a person who teaches|My teacher speaks slowly.
student|noun|a person who studies|The students are reading.
lesson|noun|a period of teaching|Today's lesson is about travel.
book|noun|pages with writing joined together|I read a book every month.
page|noun|one side of a sheet in a book|Turn to page ten.
pen|noun|a tool for writing with ink|Can I borrow your pen?
paper|noun|thin material for writing on|Write it on this paper.
word|noun|a single unit of language|This word is new for me.
sentence|noun|a group of words with a full meaning|Read the sentence aloud.
question|noun|something you ask|I have a question.
story|noun|a description of events, real or invented|She told us a short story.
name|noun|what a person or thing is called|What is your name?
family|noun|parents, children and relatives|My family lives in Fes.
mother|noun|a female parent|My mother cooks very well.
father|noun|a male parent|His father works in a bank.
brother|noun|a boy or man with the same parents|I have one brother.
sister|noun|a girl or woman with the same parents|My sister studies medicine.
son|noun|a male child|Their son is five.
daughter|noun|a female child|Her daughter sings.
child|noun|a young person|Every child needs sleep.
children|noun|more than one child|The children are playing.
friend|noun|a person you like and know well|He is my best friend.
people|noun|more than one person|Many people were waiting.
man|noun|an adult male person|A man asked for you.
woman|noun|an adult female person|The woman at the desk can help.
boy|noun|a young male person|The boy is learning to read.
girl|noun|a young female person|The girl won the race.
person|noun|one human being|One person is still missing.
water|noun|the clear liquid we drink|Drink water with your meal.
food|noun|what people eat|The food here is simple and good.
bread|noun|a food baked from flour|We buy bread every morning.
milk|noun|the white drink from cows|There is no milk in the fridge.
tea|noun|a hot drink made from leaves|Moroccan tea is sweet.
coffee|noun|a hot drink made from beans|I drink coffee after lunch.
fruit|noun|the sweet part of a plant you eat|Eat fruit every day.
meat|noun|the flesh of animals used as food|We eat meat on Fridays.
rice|noun|small white grains you boil|She cooked rice with vegetables.
egg|noun|the oval thing a bird lays|I eat two eggs for breakfast.
money|noun|coins and notes used to buy things|I have no money with me.
price|noun|how much something costs|The price is too high.
shop|noun|a place where things are sold|The shop closes at nine.
market|noun|a place with many small sellers|The market is busy on Sunday.
city|noun|a large town|Fes is an old city.
town|noun|a place with houses and shops|It is a quiet town.
village|noun|a very small town|My grandmother lives in a village.
street|noun|a road with houses in a town|Our street is narrow.
road|noun|a way for cars to travel|The road to the coast is long.
car|noun|a vehicle with four wheels|He washes his car on Sundays.
bus|noun|a large vehicle for many people|I take the bus to work.
train|noun|a long vehicle on rails|The train leaves at six.
plane|noun|a vehicle that flies|The plane landed late.
bike|noun|a vehicle with two wheels and pedals|She rides her bike to school.
phone|noun|a device for calling and messages|My phone is charging.
computer|noun|a machine for working with data|I work on my computer.
internet|noun|the network that connects computers|The internet is slow today.
message|noun|words you send to someone|I sent you a message.
email|noun|a message sent by computer|Check your email, please.
time|noun|the passing of minutes, hours and days|We have no time left.
hour|noun|sixty minutes|The film is two hours long.
minute|noun|sixty seconds|Wait a minute, please.
week|noun|seven days|I work five days a week.
month|noun|one of the twelve parts of a year|We move next month.
year|noun|twelve months|This year went fast.
morning|noun|the early part of the day|I study in the morning.
afternoon|noun|the part after midday|We meet in the afternoon.
evening|noun|the part before night|The evening was cool.
night|noun|the dark part of the day|He works at night.
day|noun|twenty-four hours|It was a long day.
weekend|noun|Saturday and Sunday|What do you do at the weekend?
holiday|noun|a day or period with no work|We travel during the holiday.
weather|noun|the state of the air outside|The weather is cold today.
rain|noun|water falling from clouds|The rain stopped at noon.
sun|noun|the star that gives us light|The sun is strong today.
wind|noun|air that moves|The wind is cold.
snow|noun|soft white flakes falling in winter|There is snow on the hills.
job|noun|the work someone does for money|She has a new job.
office|noun|a place where people work|The office is on the third floor.
hospital|noun|a place where sick people are treated|He is in hospital.
doctor|noun|a person trained to treat illness|The doctor saw me quickly.
nurse|noun|a person who cares for sick people|The nurse was very kind.
health|noun|the state of your body|Walking is good for your health.
body|noun|the whole physical form of a person|Your body needs rest.
head|noun|the top part of the body|My head hurts.
hand|noun|the part at the end of the arm|Raise your hand.
eye|noun|the part you see with|Close your eyes.
ear|noun|the part you hear with|She whispered in my ear.
mouth|noun|the opening you eat and speak with|Open your mouth wide.
voice|noun|the sound you make when you speak|Her voice is calm.
sound|noun|something you can hear|I heard a strange sound.
music|noun|sounds arranged in a pleasing way|I listen to music on the bus.
song|noun|a short piece of music with words|That song is in my head.
film|noun|a story shown as moving pictures|We watched a film last night.
picture|noun|a drawing, painting or photo|Look at this picture.
colour|noun|red, blue, green and the like|What colour do you like?
light|noun|the brightness that lets you see|Turn on the light.
dark|noun|the state with no light|It gets dark at six.
language|noun|the words people use to speak|I am learning a new language.
accent|noun|the way someone pronounces words|She has an American accent.
pronunciation|noun|the way a word is said|Your pronunciation is clearer now.
exercise|noun|an activity done to practise|Do the exercise twice.
example|noun|one thing that shows a pattern|Give me an example.
meaning|noun|what something says or stands for|What is the meaning here?
translation|noun|the same words in another language|I read the translation first.
dictionary|noun|a book or app of word meanings|Look it up in the dictionary.
memory|noun|the ability to remember|My memory is not perfect.
mistake|noun|something done wrongly|Everyone makes mistakes.
progress|noun|movement towards a better state|You are making progress.
level|noun|how high or how advanced|This text is above my level.
test|noun|a set of questions to check learning|We have a test on Monday.
exam|noun|an important official test|The exam is in June.
score|noun|the number of points you get|My score was better today.
goal|noun|something you want to reach|My goal is to speak freely.
habit|noun|something you do regularly|Reading is a good habit.
routine|noun|a set way of doing things|My morning routine is simple.
big|adjective|large in size|They live in a big house.
small|adjective|not large|The room is small but clean.
long|adjective|measuring a lot from end to end|It was a long day.
short|adjective|not long|Write a short answer.
new|adjective|not old, made recently|I bought a new pen.
old|adjective|having lived or existed a long time|My phone is old.
young|adjective|not old in age|The children are young.
good|adjective|of high quality, or pleasant|That is a good idea.
bad|adjective|of poor quality, or unpleasant|The weather was bad.
happy|adjective|feeling pleased|She looked happy.
sad|adjective|feeling unhappy|He was sad to leave.
tired|adjective|needing rest|I am too tired to study.
hungry|adjective|needing food|The children are hungry.
thirsty|adjective|needing a drink|I am thirsty.
busy|adjective|having a lot to do|The shop is busy today.
easy|adjective|not difficult|The first exercise is easy.
hard|adjective|difficult, or not soft|The last question was hard.
important|adjective|having a lot of value|Sleep is important.
beautiful|adjective|very pleasing to see or hear|The old city is beautiful.
dirty|adjective|not clean|Your shoes are dirty.
fast|adjective|moving quickly|He speaks fast.
slow|adjective|not fast|The bus is slow today.
early|adjective|before the usual time|We arrived early.
late|adjective|after the usual time|Sorry I am late.
right|adjective|correct, or on the other side of left|That is the right answer.
wrong|adjective|not correct|I wrote the wrong word.
true|adjective|in agreement with the facts|The story is true.
different|adjective|not the same|Every accent is different.
free|adjective|costing nothing, or not busy|The app is free.
full|adjective|holding as much as it can|The bus was full.
empty|adjective|with nothing inside|The room is empty.
strong|adjective|having a lot of power|He has a strong voice.
weak|adjective|not strong|The signal is weak.
quiet|adjective|making little noise|The street is quiet.
loud|adjective|making a lot of noise|The music is too loud.
safe|adjective|not in danger|The road is safe at night.
dangerous|adjective|able to cause harm|Fast driving is dangerous.
kind|adjective|caring about others|She is kind to everyone.
polite|adjective|showing good manners|He is always polite.
funny|adjective|making people laugh|The film was funny.
boring|adjective|not interesting|The lesson was boring.
interesting|adjective|holding your attention|It is an interesting question.
ready|adjective|prepared for something|Are you ready to start?
sure|adjective|certain about something|I am sure of it.
possible|adjective|able to happen|It is possible to finish today.
useful|adjective|helpful for a purpose|This list is useful.
careful|adjective|paying attention to avoid harm|Be careful with the glass.
healthy|adjective|in good health|Simple food keeps you healthy.
angry|adjective|feeling strong displeasure|He was angry about the delay.
afraid|adjective|feeling fear|I am afraid of the dark.
proud|adjective|pleased about what was done|She is proud of her work.
surprised|adjective|not expecting something|I was surprised to see him.
worried|adjective|thinking that something bad may happen|She is worried about the exam.
calm|adjective|not excited or nervous|Stay calm and speak slowly.
confident|adjective|sure of yourself|He sounds confident in English.
patient|adjective|able to wait without getting angry|Be patient with yourself.
honest|adjective|telling the truth|He gave an honest answer.
brave|adjective|not showing fear|It was a brave decision.
lucky|adjective|having good things by chance|You are lucky to be here.
sorry|adjective|feeling sad about something you did|I am sorry for the mistake.
welcome|adjective|gladly received|You are welcome here.
`;
  var map = Object.create(null);
  RAW.split("\n").forEach(function (line) {
    line = line.trim();
    if (!line) return;
    var p = line.split("|");
    if (p.length < 4) return;
    var w = p[0].trim().toLowerCase();
    if (!map[w]) map[w] = { pos: p[1].trim(), meaning: p[2].trim(), example: p[3].trim() };
  });

  function lookup(word) {
    var w = String(word || "").toLowerCase();
    if (!w) return null;
    if (map[w]) return map[w];
    var forms = [];
    if (/ies$/.test(w)) forms.push(w.slice(0, -3) + "y");
    if (/ied$/.test(w)) forms.push(w.slice(0, -3) + "y");
    if (/es$/.test(w)) forms.push(w.slice(0, -2));
    if (/s$/.test(w)) forms.push(w.slice(0, -1));
    if (/ed$/.test(w)) { forms.push(w.slice(0, -2)); forms.push(w.slice(0, -1)); }
    if (/ing$/.test(w)) {
      forms.push(w.slice(0, -3));
      forms.push(w.slice(0, -3) + "e");
      if (/(.)\1$/.test(w.slice(0, -3))) forms.push(w.slice(0, -4));
    }
    if (/ly$/.test(w)) forms.push(w.slice(0, -2));
    if (/er$/.test(w)) forms.push(w.slice(0, -2));
    if (/est$/.test(w)) forms.push(w.slice(0, -3));
    for (var i = 0; i < forms.length; i++) {
      if (map[forms[i]]) return map[forms[i]];
    }
    return null;
  }

  window.lookupWord = lookup;
  window.DICT_SIZE = Object.keys(map).length;
})();
