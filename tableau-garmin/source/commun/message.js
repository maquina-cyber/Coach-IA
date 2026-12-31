/* Le message à donner à Claude : le même sur la page d'accueil et dans chaque démonstration. */
const DEPOT = 'https://github.com/maquina-cyber/Coach-IA';
const jjmm = d => String(d || '').split('-').reverse().join('/'), nombre = n => String(n).replace('.', ',');
const lignesCourses = C => C.filter(c => c.nom && c.d).map(c => `- ${c.nom}, ${jjmm(c.d)}${c.km ? `, ${nombre(c.km)} km` : ''}${c.dplus ? `, ${nombre(c.dplus)} m de montée` : ''}${c.but ? ' (objectif principal)' : ''}`);
function messageClaude({ id, nom, quoi, courses = [], payant = false, pro = payant }) {
  const L = lignesCourses(courses);
  return `Crée mon tableau de bord Garmin, style « ${nom} » (${quoi}).

1. Dans ton espace de travail, lance : git clone --depth 1 ${DEPOT}
2. Lis Coach-IA/tableau-garmin/MODE-D-EMPLOI.md et suis-le à la lettre, avec le style « ${id} ».
3. Mes données viennent de mon connecteur MissingMCP, en lecture seule. N'invente aucun chiffre.

Mon compte Claude est ${payant ? 'payant (Pro ou Max) : fais la page connectée' : pro ? 'payant, mais je suis sur téléphone : fais la page remplie' : 'gratuit'}.
${L.length ? `Mes prochaines courses :\n${L.join('\n')}` : 'Je n\'ai pas encore de course prévue.'}

${payant ? 'Donne-moi la page en artefact privé.' : 'Envoie-moi d\'abord la page en fichier, puis crée l\'artefact privé.'} Le dessin vient du dépôt : ne le change pas.
Si la copie du dépôt échoue, ne cherche pas sur le web : dis-moi d'ouvrir Paramètres, Capacités, d'activer « Utiliser Internet lors de la création de fichiers », puis d'écrire « C'est bon ».`;
}
