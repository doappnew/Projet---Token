# Lot 2 : 15 questions par catégorie (culture, sciences, sport, histoire). Chaque fait a été relu sur sa source le 2026-12-14/15.
import json
W = 'https://en.wikipedia.org/wiki/'
Q = []
def q(cat, level, question, options, correct, explanation, src, country=None, region=None):
    assert len(options) == 4 and 0 <= correct <= 3
    Q.append(dict(category=cat, level=level, country=country, region=region, question=question, options=options,
                  correct_index=correct, explanation=explanation, source_url=W + src, verified_at='2026-12-15'))

# ---------- Culture générale ----------
q('culture','debutant',"Quel est le plus grand océan de la planète ?",["L'océan Atlantique","L'océan Indien","L'océan Pacifique","L'océan Arctique"],2,
  "Le Pacifique est le plus grand et le plus profond des océans, avec environ 165 millions de km². Son point le plus profond, la fosse des Mariannes (Challenger Deep), atteint environ 10 928 mètres.",'Pacific_Ocean')
q('culture','debutant',"Quelle est la plus haute montagne du monde au-dessus du niveau de la mer ?",["Le K2","Le mont Blanc","Le Kilimandjaro","L'Everest"],3,
  "L'Everest culmine à 8 848,86 m, une mesure annoncée conjointement par le Népal et la Chine le 8 décembre 2020. Son sommet se trouve sur leur frontière.",'Mount_Everest')
q('culture','debutant',"Quelle est la capitale de l'Australie ?",["Sydney","Melbourne","Canberra","Perth"],2,
  "Canberra est la capitale de l'Australie. Elle a été choisie comme compromis entre Sydney et Melbourne, les deux plus grandes villes du pays, et nommée officiellement en 1913.",'Canberra')
q('culture','debutant',"Qui a peint la Joconde, exposée au musée du Louvre à Paris ?",["Michel-Ange","Raphaël","Léonard de Vinci","Botticelli"],2,
  "La Joconde a été peinte par Léonard de Vinci, probablement entre 1503 et 1506, même s'il a pu y travailler jusque vers 1517. Elle est normalement au Louvre depuis 1797.",'Mona_Lisa')
q('culture','debutant',"Quel est le continent le plus grand par la superficie et par la population ?",["L'Afrique","L'Asie","L'Amérique du Nord","L'Europe"],1,
  "L'Asie couvre environ 44,6 millions de km², soit environ 30 % des terres émergées, et réunit à peu près 60 % de la population mondiale.",'Asia')
q('culture','debutant',"Quelle est la langue officielle du Brésil ?",["L'espagnol","Le portugais","Le français","L'anglais"],1,
  "Le portugais est la langue officielle du Brésil, dont la capitale est Brasília. C'est le seul pays lusophone des Amériques.",'Brazil')
q('culture','intermediaire',"En quelle année la tour Eiffel a-t-elle été achevée ?",["1789","1889","1900","1925"],1,
  "La tour Eiffel a été achevée en 1889 pour l'Exposition universelle de Paris. Elle mesure environ 330 mètres antenne comprise.",'Eiffel_Tower')
q('culture','intermediaire',"Quel est le plus petit État souverain du monde ?",["Monaco","Saint-Marin","Le Vatican","Le Liechtenstein"],2,
  "Le Vatican est le plus petit État souverain du monde par la superficie (environ 0,49 km²) et par la population. Il a été créé en 1929 par les accords du Latran.",'Vatican_City')
q('culture','intermediaire',"En quelle année l'Organisation des Nations unies a-t-elle été fondée ?",["1919","1945","1955","1960"],1,
  "La Charte des Nations unies a été signée le 26 juin 1945 et est entrée en vigueur le 24 octobre 1945. Le siège est à New York et l'ONU compte aujourd'hui 193 États membres.",'United_Nations')
q('culture','intermediaire',"Quel continent n'a aucun habitant permanent ?",["L'Océanie","L'Antarctique","L'Europe","L'Amérique du Sud"],1,
  "L'Antarctique n'a pas de population permanente, seulement des chercheurs dans des stations. C'est le continent le plus froid, le plus sec et le plus venteux : −89,2 °C y ont été mesurés en 1983.",'Antarctica')
q('culture','intermediaire',"Quelle langue compte le plus de locuteurs natifs dans le monde ?",["L'anglais","L'espagnol","Le mandarin","L'hindi"],2,
  "Le mandarin est souvent classé premier par le nombre de locuteurs natifs, environ 990 millions en 2022.",'Mandarin_Chinese')
q('culture','intermediaire',"Dans quelle ville italienne se déroule l'histoire de Roméo et Juliette, de Shakespeare ?",["Rome","Vérone","Venise","Florence"],1,
  "La pièce de William Shakespeare se déroule à Vérone. Elle aurait été écrite entre 1591 et 1595 et sa première édition imprimée date de 1597.",'Romeo_and_Juliet')
q('culture','intermediaire',"Quel est le plus grand pays du monde par sa superficie ?",["Le Canada","La Chine","Les États-Unis","La Russie"],3,
  "La Russie est le plus grand pays du monde, avec environ 17,1 millions de km². Sa capitale est Moscou.",'Russia')
q('culture','avance',"Quel fleuve transporte le plus grand volume d'eau au monde ?",["Le Nil","L'Amazone","Le Yangtsé","Le Congo"],1,
  "L'Amazone est le fleuve au plus grand débit du monde, de l'ordre de 215 000 à 230 000 m³ par seconde. Il se jette dans l'océan Atlantique et coule surtout au Brésil et au Pérou.",'Amazon_River')
q('culture','expert',"Quelle ville est le siège du gouvernement fédéral suisse et sert de capitale de fait ?",["Zurich","Genève","Berne","Lausanne"],2,
  "Berne est la « ville fédérale » : la Constitution suisse ne désigne pas officiellement de capitale. Le Tribunal fédéral siège, lui, à Lausanne.",'Bern',country='Suisse')

# ---------- Sciences et technologies ----------
q('sciences','debutant',"Quelle planète est surnommée la planète rouge ?",["Vénus","Mars","Jupiter","Mercure"],1,
  "Mars doit sa couleur rouge-orangé à l'oxyde de fer (rouille) de sa surface. C'est la quatrième planète depuis le Soleil et elle a deux lunes, Phobos et Deimos.",'Mars')
q('sciences','debutant',"Quelle est la plus grande planète du système solaire ?",["Saturne","Jupiter","Neptune","La Terre"],1,
  "Jupiter est la plus grande planète du système solaire. Sa masse représente près de 2,5 fois celle de toutes les autres planètes réunies.",'Jupiter')
q('sciences','debutant',"Quel est le symbole chimique de l'or ?",["Ag","Au","Go","Or"],1,
  "Le symbole de l'or est Au, du latin « aurum ». Son numéro atomique est 79.",'Gold')
q('sciences','debutant',"Quel gaz les plantes rejettent-elles lors de la photosynthèse ?",["Le dioxyde de carbone","L'oxygène","L'azote","L'hydrogène"],1,
  "Les plantes absorbent du dioxyde de carbone et rejettent de l'oxygène, issu de la décomposition de l'eau. La photosynthèse se déroule dans les chloroplastes, grâce à la chlorophylle qui capte la lumière.",'Photosynthesis')
q('sciences','debutant',"Une année-lumière mesure…",["Une durée","Une distance","Une vitesse","Une énergie"],1,
  "Malgré le mot « année », l'année-lumière est une unité de distance : environ 9 460 milliards de kilomètres, la distance parcourue par la lumière en un an.",'Light-year')
q('sciences','intermediaire',"Quelle est la forme de la molécule d'ADN ?",["Une chaîne simple et droite","Une double hélice","Une triple spirale","Un anneau plat"],1,
  "L'ADN est une double hélice, modèle proposé par James Watson et Francis Crick et publié dans Nature le 25 avril 1953. Les travaux de Rosalind Franklin ont été essentiels pour y parvenir.",'DNA')
q('sciences','intermediaire',"Combien d'os compte le squelette d'un adulte ?",["106","206","306","412"],1,
  "Un adulte a environ 206 os. Un nouveau-né en a environ 270, car certains os se soudent en grandissant.",'Human_skeleton')
q('sciences','intermediaire',"Quelle est la vitesse de la lumière dans le vide ?",["Environ 30 000 km/s","Environ 150 000 km/s","Environ 300 000 km/s","Environ 3 000 000 km/s"],2,
  "La lumière se propage dans le vide à 299 792 458 m/s, soit environ 300 000 km/s. Cette valeur sert aujourd'hui à définir le mètre.",'Speed_of_light')
q('sciences','intermediaire',"Quelle grandeur le hertz (Hz) mesure-t-il ?",["La puissance","La fréquence","La tension électrique","L'énergie"],1,
  "Le hertz est l'unité de fréquence : un hertz correspond à un cycle par seconde. Il porte le nom du physicien allemand Heinrich Hertz.",'Hertz')
q('sciences','intermediaire',"Quel élément chimique est le plus léger et le plus abondant de l'Univers ?",["L'hélium","L'hydrogène","L'oxygène","Le carbone"],1,
  "L'hydrogène, de numéro atomique 1, est l'élément le plus léger et le plus abondant de l'Univers : environ 75 % de la matière ordinaire en masse.",'Hydrogen')
q('sciences','intermediaire',"Qui a proposé le World Wide Web au CERN en 1989 ?",["Bill Gates","Tim Berners-Lee","Steve Jobs","Linus Torvalds"],1,
  "Tim Berners-Lee a soumis sa proposition en mars 1989 au CERN. Le Web n'est pas Internet : c'est un ensemble de documents reliés par des liens, consultés grâce à Internet.",'World_Wide_Web')
q('sciences','avance',"Qui a publié en 1869 le premier tableau périodique des éléments largement accepté ?",["Antoine Lavoisier","Dmitri Mendeleïev","Marie Curie","Niels Bohr"],1,
  "Le chimiste russe Dmitri Mendeleïev a publié en 1869 le premier tableau périodique largement accepté. Aujourd'hui, les éléments sont classés par numéro atomique croissant et 118 sont connus.",'Periodic_table')
q('sciences','avance',"Quelle substance Alexander Fleming a-t-il découverte en 1928 ?",["L'insuline","La pénicilline","L'aspirine","La morphine"],1,
  "En 1928, Fleming a découvert la pénicilline, produite par une moisissure du genre Penicillium. Il a partagé le prix Nobel de médecine 1945 avec Howard Florey et Ernst Chain.",'Alexander_Fleming')
q('sciences','avance',"Qu'a formulé Isaac Newton dans les Principia, publiés en 1687 ?",["La théorie de la relativité","Les lois du mouvement et la gravitation universelle","La théorie de l'évolution","Le tableau périodique"],1,
  "Dans les Principia (1687), Newton expose les lois du mouvement et la gravitation universelle, qui fondent la mécanique classique.",'Isaac_Newton')
q('sciences','expert',"Quelle scientifique a reçu le prix Nobel de physique en 1903, puis celui de chimie en 1911 ?",["Rosalind Franklin","Marie Curie","Lise Meitner","Dorothy Hodgkin"],1,
  "Marie Curie a reçu le Nobel de physique en 1903 (avec Pierre Curie et Henri Becquerel), puis celui de chimie en 1911 pour la découverte du radium et du polonium. Elle fut la première femme à recevoir un prix Nobel.",'Marie_Curie')

# ---------- Sport ----------
q('sport','debutant',"Combien de joueurs d'une équipe de football sont sur le terrain, gardien compris ?",["9","10","11","12"],2,
  "Chaque équipe aligne au maximum onze joueurs sur le terrain, gardien compris. Un match adulte dure deux mi-temps de 45 minutes.",'Association_football')
q('sport','debutant',"Combien d'anneaux compte le symbole olympique ?",["4","5","6","7"],1,
  "Le symbole olympique compte cinq anneaux entrelacés, créés par Pierre de Coubertin en 1913. Ils représentent les cinq parties du monde gagnées à l'olympisme.",'Olympic_symbols')
q('sport','debutant',"Combien de joueurs d'une équipe de basket-ball sont sur le terrain en même temps ?",["4","5","6","7"],1,
  "Chaque équipe a cinq joueurs sur le terrain. Le basket-ball a été inventé en 1891 par James Naismith à Springfield, dans le Massachusetts.",'Basketball')
q('sport','debutant',"Quelle est la distance officielle d'un marathon ?",["40 km","42,195 km","45 km","50 km"],1,
  "Un marathon mesure 42,195 km. Cette distance a été fixée en 1921 à partir de celle des Jeux olympiques de Londres en 1908.",'Marathon')
q('sport','intermediaire',"Quel pays a organisé et remporté la première Coupe du monde de football, en 1930 ?",["Le Brésil","L'Uruguay","L'Argentine","L'Italie"],1,
  "La première Coupe du monde a eu lieu en 1930 en Uruguay, qui l'a gagnée en battant l'Argentine 4-2 en finale à Montevideo. Le tournoi se tient ensuite tous les quatre ans, sauf en 1942 et 1946.",'FIFA_World_Cup')
q('sport','intermediaire',"Quel tournoi du Grand Chelem se joue sur gazon ?",["Roland-Garros","Wimbledon","L'US Open","L'Open d'Australie"],1,
  "Wimbledon, à Londres, est le tournoi du Grand Chelem joué sur gazon. L'Open d'Australie et l'US Open se jouent sur dur, Roland-Garros sur terre battue.",'Grand_Slam_(tennis)')
q('sport','intermediaire',"Sur quelle surface se joue Roland-Garros ?",["Le gazon","Le dur","La terre battue","La moquette"],2,
  "Roland-Garros, à Paris, se joue sur terre battue. C'est l'un des quatre tournois du Grand Chelem.",'Grand_Slam_(tennis)')
q('sport','intermediaire',"Quel est le record du monde du 100 m d'Usain Bolt, établi en 2009 à Berlin ?",["9 s 58","9 s 69","9 s 74","9 s 85"],0,
  "Usain Bolt, sprinteur jamaïcain, a couru le 100 m en 9 s 58 aux championnats du monde de Berlin en 2009. Il y a aussi établi le record du 200 m, en 19 s 19.",'Usain_Bolt')
q('sport','intermediaire',"Combien de Coupes du monde Pelé a-t-il remportées avec le Brésil ?",["1","2","3","4"],2,
  "Pelé a gagné la Coupe du monde en 1958, 1962 et 1970 avec le Brésil, et reste le seul joueur à l'avoir fait trois fois.",'Pel%C3%A9')
q('sport','intermediaire',"Quelle ville a accueilli les premiers Jeux olympiques modernes, en 1896 ?",["Paris","Londres","Athènes","Rome"],2,
  "Les premiers Jeux olympiques modernes ont eu lieu à Athènes, du 6 au 15 avril 1896. La Grèce était le berceau des Jeux antiques.",'1896_Summer_Olympics')
q('sport','intermediaire',"Combien de joueurs d'une équipe de rugby à XV sont sur le terrain ?",["11","13","15","18"],2,
  "Le rugby à XV se joue à quinze contre quinze, en deux mi-temps de 40 minutes. Il est né au collège de Rugby, en Angleterre, au XIXe siècle.",'Rugby_union')
q('sport','intermediaire',"En 2024, quelle ville a accueilli les Jeux olympiques d'été, après les éditions de 1900 et 1924 ?",["Londres","Paris","Tokyo","Los Angeles"],1,
  "Paris a accueilli les Jeux d'été du 26 juillet au 11 août 2024, après les éditions de 1900 et de 1924.",'2024_Summer_Olympics')
q('sport','avance',"Quel pays a remporté le plus de Coupes d'Afrique des nations de football ?",["Le Cameroun","L'Égypte","Le Ghana","Le Nigeria"],1,
  "L'Égypte détient le record avec sept titres. Elle avait aussi remporté la toute première édition, en 1957 à Khartoum, en battant l'Éthiopie 4-0 en finale.",'Africa_Cup_of_Nations')
q('sport','avance',"Pourquoi le maillot du leader du Tour de France est-il jaune ?",["Pour rappeler le soleil de juillet","Parce que le journal L'Auto, créateur du Tour, était imprimé sur papier jaune","C'est la couleur de la ville d'arrivée","Pour être visible sous la pluie"],1,
  "Le maillot jaune doit sa couleur au journal L'Auto, qui a créé le Tour en 1903 et était imprimé sur papier jaune. Le maillot a été introduit en 1919.",'Tour_de_France')
q('sport','avance',"Quel marathonien éthiopien a remporté le marathon olympique de Rome en 1960 pieds nus ?",["Haile Gebrselassie","Abebe Bikila","Kenenisa Bekele","Eliud Kipchoge"],1,
  "Abebe Bikila a couru pieds nus à Rome en 1960, après que des chaussures neuves lui ont causé des ampoules. Il a gagné à nouveau à Tokyo en 1964, premier coureur à défendre son titre olympique du marathon.",'Abebe_Bikila',country='Éthiopie',region="Afrique de l'Est")

# ---------- Histoire et civilisations ----------
q('histoire','debutant',"En quelle année la Seconde Guerre mondiale s'est-elle terminée ?",["1918","1939","1945","1950"],2,
  "La guerre a commencé le 1er septembre 1939. Elle s'est terminée en Europe le 8 mai 1945 et en Asie le 2 septembre 1945, avec la capitulation du Japon.",'World_War_II')
q('histoire','debutant',"Pour quel pharaon la Grande Pyramide de Gizeh a-t-elle été construite ?",["Toutânkhamon","Khéops (Khoufou)","Ramsès II","Akhénaton"],1,
  "La Grande Pyramide a été bâtie pour Khéops (Khoufou), vers 2600 av. J.-C., en environ 26 ans. C'est la plus ancienne des Sept Merveilles du monde antique et la seule restée en grande partie intacte.",'Great_Pyramid_of_Giza',country='Égypte',region='Afrique du Nord')
q('histoire','debutant',"Quel navigateur, soutenu par les souverains d'Espagne, atteint les Bahamas en 1492 ?",["Vasco de Gama","Christophe Colomb","Fernand de Magellan","Marco Polo"],1,
  "Christophe Colomb a lancé son premier voyage en 1492, soutenu par Isabelle de Castille et Ferdinand d'Aragon. Il a touché terre aux Bahamas le 12 octobre 1492.",'Christopher_Columbus')
q('histoire','intermediaire',"Quel événement a eu lieu le 14 juillet 1789 ?",["La prise de la Bastille","L'exécution de Louis XVI","Le sacre de Napoléon","L'abolition de l'esclavage en France"],0,
  "Le 14 juillet 1789, la Bastille est prise, un épisode marquant de la Révolution française. La même année est adoptée la Déclaration des droits de l'homme et du citoyen.",'French_Revolution')
q('histoire','intermediaire',"Qui a mis au point l'imprimerie à caractères mobiles en Europe, vers 1450 ?",["Léonard de Vinci","Johannes Gutenberg","Galilée","Marco Polo"],1,
  "Johannes Gutenberg a perfectionné l'imprimerie à caractères mobiles à Strasbourg vers 1440, puis à Mayence. Sa célèbre Bible à 42 lignes a été achevée en 1455.",'Johannes_Gutenberg')
q('histoire','intermediaire',"En quelle année le mur de Berlin est-il tombé ?",["1961","1975","1989","1991"],2,
  "Le mur, dont la construction a commencé le 13 août 1961, est tombé le 9 novembre 1989. La réunification de l'Allemagne a été officielle le 3 octobre 1990.",'Berlin_Wall')
q('histoire','intermediaire',"Quel peuple de Mésopotamie est associé aux plus anciens textes en écriture cunéiforme ?",["Les Sumériens","Les Égyptiens","Les Phéniciens","Les Perses"],0,
  "Les Sumériens vivaient dans le sud de la Mésopotamie, dans l'Irak actuel. Leurs scribes pressaient des roseaux taillés en coin sur l'argile humide : c'est l'écriture cunéiforme. Uruk fut l'une de leurs grandes cités.",'Sumer')
q('histoire','intermediaire',"Quelle civilisation a construit le Machu Picchu, dans les Andes péruviennes ?",["Les Aztèques","Les Mayas","Les Incas","Les Olmèques"],2,
  "Le Machu Picchu a été construit par les Incas vers 1450, à 2 430 mètres d'altitude, dans la région de Cuzco au Pérou. Il est inscrit à l'UNESCO depuis 1983.",'Machu_Picchu')
q('histoire','intermediaire',"Quel souverain est enterré près de l'armée de terre cuite de Xi'an ?",["Gengis Khan","Qin Shi Huang","Sun Tzu","Puyi"],1,
  "Qin Shi Huang, premier empereur de la Chine unifiée en 221 av. J.-C., repose près de Xi'an. L'armée de terre cuite qui garde son mausolée a été découverte par des paysans en 1974.",'Qin_Shi_Huang',country='Chine')
q('histoire','intermediaire',"En quelle année Nelson Mandela est-il devenu président de l'Afrique du Sud ?",["1985","1990","1994","1999"],2,
  "Libéré le 11 février 1990 après 27 ans de prison, Nelson Mandela est devenu président en 1994, à l'issue des premières élections démocratiques ouvertes à tous.",'Nelson_Mandela',country='Afrique du Sud',region='Afrique australe')
q('histoire','intermediaire',"Dans quelle ville se trouve le Colisée, achevé en l'an 80 sous l'empereur Titus ?",["Athènes","Rome","Constantinople","Carthage"],1,
  "Le Colisée est à Rome. Commencé sous Vespasien vers 70-72, il a été achevé en l'an 80 sous Titus. On y organisait des combats de gladiateurs et d'autres spectacles pour des dizaines de milliers de spectateurs.",'Colosseum')
q('histoire','avance',"Quelle date marque traditionnellement la chute de l'Empire romain d'Occident ?",["410","476","800","1453"],1,
  "En 476, le roi germanique Odoacre dépose Romulus Augustule, dernier empereur d'Occident. D'autres dates sont parfois proposées, comme 410 (pillage de Rome).",'Fall_of_the_Western_Roman_Empire')
q('histoire','avance',"Quel réformateur athénien est associé à l'essor de la démocratie à Athènes, vers 508 av. J.-C. ?",["Clisthène","Périclès","Socrate","Alexandre le Grand"],0,
  "Les réformes de Clisthène, en 508-507 av. J.-C., sont au cœur de la naissance de la démocratie athénienne. L'Assemblée était ouverte aux hommes libres adultes : les femmes, les esclaves et les étrangers résidents en étaient exclus.",'Athenian_democracy')
q('histoire','avance',"Sous quelle grande ville moderne se trouvent les ruines de Tenochtitlan, capitale des Mexicas ?",["Lima","Mexico","Bogotá","La Havane"],1,
  "Tenochtitlan a été fondée par les Mexicas vers 1325 sur une île du lac Texcoco. Prise par les Espagnols en 1521, ses ruines sont dans le centre historique de Mexico.",'Tenochtitlan')
q('histoire','expert',"Quel roi du royaume d'Aksoum s'est converti au christianisme vers 325 ?",["Ézana","Ménélik II","Lalibela","Téwodros II"],0,
  "Le roi Ézana s'est converti vers 325. Aksoum, dans l'Érythrée et le nord de l'Éthiopie actuels, contrôlait une route commerciale de la mer Rouge entre Rome et l'Inde, frappait sa monnaie et utilisait l'écriture guèze.",'Kingdom_of_Aksum',country='Éthiopie',region="Afrique de l'Est")

assert len(Q) == 60, len(Q)
from collections import Counter
print(Counter(x['category'] for x in Q))
json.dump(Q, open('content/questions/batch-002.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
