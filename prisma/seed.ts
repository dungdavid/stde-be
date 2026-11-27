/**
 * Development seed data. Never run against a database holding real user data.
 * Credentials below are for local development only and are intentionally
 * documented in docs/DEVELOPMENT_GUIDE.md.
 *
 * Two layers of data are seeded:
 *  1. Generic dev accounts (teacher.dev / student.dev) + one base vocabulary
 *     set/classroom, kept for quick functional smoke-testing.
 *  2. A richer "demo persona" dataset (teachers, students, vocabulary sets,
 *     classrooms, assignments, quizzes, learning progress, notifications)
 *     that mirrors the content shown in the front-end UI mockups under
 *     UX-UI/stitch_english_flashcard_claymorphism_website, so the front-end
 *     can be built against realistic data returned by the real API.
 */
import {
  AssignmentSubmissionStatus,
  NotificationType,
  PrismaClient,
  QuizAttemptStatus,
  QuizQuestionType,
  UserRole,
  Visibility,
  XpReason,
} from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

const DEV_TEACHER_EMAIL = 'teacher.dev@stde.local';
const DEV_TEACHER_PASSWORD = 'Teacher@12345';
const DEV_STUDENT_EMAIL = 'student.dev@stde.local';
const DEV_STUDENT_PASSWORD = 'Student@12345';
const DEMO_PASSWORD = 'Demo@12345';

/** Deterministic, valid-v4-looking UUID so re-running the seed stays idempotent. */
function fixedUuid(category: number, n: number): string {
  const last12 = `${category}`.padStart(2, '0') + `${n}`.padStart(10, '0');
  return `00000000-0000-4000-8000-${last12}`;
}

async function upsertUser(params: {
  email: string;
  password: string;
  role: UserRole;
  fullName: string;
  gradeLevel?: number;
  school?: string;
}) {
  const passwordHash = await argon2.hash(params.password, { type: argon2.argon2id });
  return prisma.user.upsert({
    where: { email: params.email },
    update: {},
    create: {
      email: params.email,
      passwordHash,
      role: params.role,
      profile: {
        create: {
          fullName: params.fullName,
          gradeLevel: params.gradeLevel,
          school: params.school,
        },
      },
      gamificationProfile: { create: {} },
    },
  });
}

interface CardDef {
  word: string;
  phonetic?: string;
  meaningVi: string;
  definitionEn?: string;
  exampleEn?: string;
  exampleVi?: string;
}

async function seedVocabularySet(params: {
  setNumber: number;
  title: string;
  description: string;
  gradeId: string;
  topicId: string;
  ownerId: string;
  cards: CardDef[];
}) {
  const setId = fixedUuid(1, params.setNumber);
  const set = await prisma.vocabularySet.upsert({
    where: { id: setId },
    update: {},
    create: {
      id: setId,
      title: params.title,
      description: params.description,
      gradeId: params.gradeId,
      topicId: params.topicId,
      ownerId: params.ownerId,
      visibility: Visibility.PUBLIC,
      status: 'PUBLISHED',
    },
  });

  const cards = [];
  for (const [index, def] of params.cards.entries()) {
    const cardId = fixedUuid(2, params.setNumber * 100 + index);
    const card = await prisma.vocabularyCard.upsert({
      where: { id: cardId },
      update: {},
      create: {
        id: cardId,
        word: def.word,
        phonetic: def.phonetic,
        meaningVi: def.meaningVi,
        definitionEn: def.definitionEn,
        exampleEn: def.exampleEn,
        exampleVi: def.exampleVi,
        createdById: params.ownerId,
      },
    });
    cards.push(card);

    await prisma.vocabularySetCard.upsert({
      where: {
        vocabularySetId_vocabularyCardId: { vocabularySetId: set.id, vocabularyCardId: card.id },
      },
      update: {},
      create: { vocabularySetId: set.id, vocabularyCardId: card.id, order: index },
    });
  }

  return { set, cards };
}

async function main() {
  // ---------------------------------------------------------------------
  // 1. Grades & topics
  // ---------------------------------------------------------------------
  console.log('Seeding grades...');
  const grades = await Promise.all(
    [6, 7, 8, 9].map((level) =>
      prisma.grade.upsert({
        where: { level },
        update: {},
        create: { level, name: `Grade ${level}` },
      }),
    ),
  );
  const gradeByLevel = Object.fromEntries(grades.map((g) => [g.level, g]));

  console.log('Seeding topics...');
  const topicDefs = [
    { slug: 'family', name: 'Family' },
    { slug: 'school', name: 'School Life' },
    { slug: 'animals', name: 'Animals' },
    { slug: 'food-drinks', name: 'Food and Drinks' },
    { slug: 'travel', name: 'Travel' },
    { slug: 'health-nutrition', name: 'Health and Nutrition' },
    { slug: 'science-tech', name: 'Science and Technology' },
    { slug: 'daily-routines', name: 'Daily Routines' },
    { slug: 'exam-prep-grade10', name: 'Grade 10 Entrance Exam Prep' },
    { slug: 'hobbies', name: 'Hobbies' },
    { slug: 'community-service', name: 'Community Service' },
  ];
  const topics = await Promise.all(
    topicDefs.map((t) => prisma.topic.upsert({ where: { slug: t.slug }, update: {}, create: t })),
  );
  const topicBySlug = Object.fromEntries(topics.map((t) => [t.slug, t]));

  // ---------------------------------------------------------------------
  // 2. Generic dev accounts (kept for quick functional testing)
  // ---------------------------------------------------------------------
  console.log('Seeding generic dev accounts...');
  const devTeacher = await upsertUser({
    email: DEV_TEACHER_EMAIL,
    password: DEV_TEACHER_PASSWORD,
    role: UserRole.TEACHER,
    fullName: 'Nguyen Van Teacher',
  });
  const devStudent = await upsertUser({
    email: DEV_STUDENT_EMAIL,
    password: DEV_STUDENT_PASSWORD,
    role: UserRole.STUDENT,
    fullName: 'Tran Thi Student',
    gradeLevel: 6,
  });

  console.log('Seeding base vocabulary set + cards...');
  await seedVocabularySet({
    setNumber: 0,
    title: 'Family Members - Grade 6',
    description: 'Basic vocabulary about family members.',
    gradeId: gradeByLevel[6].id,
    topicId: topicBySlug.family.id,
    ownerId: devTeacher.id,
    cards: [
      { word: 'mother', phonetic: '/ˈmʌð.ər/', meaningVi: 'mẹ' },
      { word: 'father', phonetic: '/ˈfɑː.ðər/', meaningVi: 'bố' },
      { word: 'sister', phonetic: '/ˈsɪs.tər/', meaningVi: 'em/chị gái' },
      { word: 'brother', phonetic: '/ˈbrʌð.ər/', meaningVi: 'em/anh trai' },
      { word: 'grandmother', phonetic: '/ˈɡrænˌmʌð.ər/', meaningVi: 'bà' },
    ].map((c) => ({
      ...c,
      definitionEn: `A family member: ${c.word}.`,
      exampleEn: `My ${c.word} is very kind.`,
      exampleVi: `${c.meaningVi} của tôi rất tốt bụng.`,
    })),
  });

  console.log('Seeding achievements...');
  const achievementStreak7 = await prisma.achievement.upsert({
    where: { code: 'STREAK_7_DAYS' },
    update: {},
    create: {
      code: 'STREAK_7_DAYS',
      name: '7-Day Streak',
      description: 'Practiced for 7 days in a row.',
      xpReward: 50,
    },
  });
  await prisma.achievement.upsert({
    where: { code: 'STREAK_30_DAYS' },
    update: {},
    create: {
      code: 'STREAK_30_DAYS',
      name: '30-Day Streak',
      description: 'Practiced for 30 days in a row.',
      xpReward: 200,
    },
  });

  console.log('Seeding base classroom...');
  const baseClassroom = await prisma.classroom.upsert({
    where: { inviteCode: 'DEV1234' },
    update: {},
    create: {
      name: 'Class 6A - Demo',
      description: 'Development sample classroom.',
      teacherId: devTeacher.id,
      inviteCode: 'DEV1234',
    },
  });
  await prisma.classroomMember.upsert({
    where: { classroomId_studentId: { classroomId: baseClassroom.id, studentId: devStudent.id } },
    update: {},
    create: { classroomId: baseClassroom.id, studentId: devStudent.id },
  });

  // ---------------------------------------------------------------------
  // 3. Demo persona accounts (mirrors the UI mockups)
  // ---------------------------------------------------------------------
  console.log('Seeding demo persona accounts...');
  const SCHOOL = 'THCS Chu Văn An';

  const teacherHoangMai = await upsertUser({
    email: 'hoang.mai@stde.local',
    password: DEMO_PASSWORD,
    role: UserRole.TEACHER,
    fullName: 'Cô Hoàng Mai',
    school: SCHOOL,
  });
  const teacherThuTrang = await upsertUser({
    email: 'thu.trang@stde.local',
    password: DEMO_PASSWORD,
    role: UserRole.TEACHER,
    fullName: 'Cô Nguyễn Thu Trang',
    school: SCHOOL,
  });
  const teacherDavidMiller = await upsertUser({
    email: 'david.miller@stde.local',
    password: DEMO_PASSWORD,
    role: UserRole.TEACHER,
    fullName: 'Thầy David Miller',
    school: 'English Speaking Club',
  });
  const teacherTranMaiAnh = await upsertUser({
    email: 'tran.maianh@stde.local',
    password: DEMO_PASSWORD,
    role: UserRole.TEACHER,
    fullName: 'Cô Trần Mai Anh',
    school: SCHOOL,
  });
  const teacherMaiAnh = await upsertUser({
    email: 'mai.anh@stde.local',
    password: DEMO_PASSWORD,
    role: UserRole.TEACHER,
    fullName: 'Cô Mai Anh',
    school: 'THCS Giảng Võ',
  });
  const teacherMinhDuc = await upsertUser({
    email: 'minh.duc@stde.local',
    password: DEMO_PASSWORD,
    role: UserRole.TEACHER,
    fullName: 'Thầy Minh Đức',
    school: 'English Official Center',
  });

  const studentDuyAnh = await upsertUser({
    email: 'duy.anh@stde.local',
    password: DEMO_PASSWORD,
    role: UserRole.STUDENT,
    fullName: 'Nguyễn Trần Duy Anh',
    gradeLevel: 7,
    school: SCHOOL,
  });
  const studentLinhChi = await upsertUser({
    email: 'linh.chi@stde.local',
    password: DEMO_PASSWORD,
    role: UserRole.STUDENT,
    fullName: 'Linh Chi',
    gradeLevel: 7,
    school: SCHOOL,
  });
  const studentMinhKhoi = await upsertUser({
    email: 'minh.khoi@stde.local',
    password: DEMO_PASSWORD,
    role: UserRole.STUDENT,
    fullName: 'Minh Khôi',
    gradeLevel: 7,
    school: SCHOOL,
  });

  await upsertUser({
    email: 'admin@stde.local',
    password: DEMO_PASSWORD,
    role: UserRole.ADMIN,
    fullName: 'Platform Admin',
  });

  // ---------------------------------------------------------------------
  // 4. Vocabulary sets matching the "Khám phá" (Explore) page grid
  // ---------------------------------------------------------------------
  console.log('Seeding demo vocabulary sets + cards...');

  const { set: setHealthyLiving, cards: cardsHealthyLiving } = await seedVocabularySet({
    setNumber: 1,
    title: 'Unit 2: Healthy Living - Sống Khỏe & Dinh Dưỡng',
    description:
      'Trọn bộ từ vựng cốt lõi về chế độ ăn uống lành mạnh, dinh dưỡng và thói quen thể chất, chuẩn sách Global Success Lớp 7.',
    gradeId: gradeByLevel[7].id,
    topicId: topicBySlug['health-nutrition'].id,
    ownerId: teacherHoangMai.id,
    cards: [
      {
        word: 'calorie',
        phonetic: '/ˈkæləri/',
        meaningVi: 'lượng calo, năng lượng từ thức ăn',
        definitionEn: 'A unit of energy supplied by food.',
        exampleEn: 'Running for 30 minutes burns around 300 calories.',
        exampleVi: 'Chạy bộ trong 30 phút tiêu hao khoảng 300 calo.',
      },
      {
        word: 'nutrient',
        phonetic: '/ˈnjuːtriənt/',
        meaningVi: 'chất dinh dưỡng, dưỡng chất thiết yếu',
        definitionEn: 'A substance that provides nourishment for growth.',
        exampleEn: 'Vegetables contain essential nutrients and vitamins.',
        exampleVi: 'Rau xanh chứa nhiều chất dinh dưỡng và vitamin thiết yếu.',
      },
      {
        word: 'vegetarian',
        phonetic: '/ˌvedʒəˈteəriən/',
        meaningVi: 'người ăn chay',
        definitionEn: 'A person who does not eat meat or fish.',
        exampleEn: 'My cousin chose to become a vegetarian last year.',
        exampleVi: 'Anh họ mình đã quyết định ăn chay từ năm ngoái.',
      },
      {
        word: 'balanced diet',
        phonetic: '/ˌbælənst ˈdaɪət/',
        meaningVi: 'chế độ ăn uống cân bằng, khoa học',
        definitionEn: 'An eating pattern that includes proper proportions of all food groups.',
        exampleEn: 'A balanced diet gives your body energy throughout the day.',
        exampleVi: 'Chế độ ăn cân bằng mang lại cho bạn nguồn năng lượng cả ngày dài.',
      },
      {
        word: 'allergy',
        phonetic: '/ˈælədʒi/',
        meaningVi: 'dị ứng',
        definitionEn: 'A harmful reaction of the body to a particular substance.',
        exampleEn: 'Minh has an allergy to seafood, so he avoids shrimp.',
        exampleVi: 'Minh bị dị ứng hải sản, vì vậy bạn ấy không ăn tôm.',
      },
      {
        word: 'workout',
        phonetic: '/ˈwɜːkaʊt/',
        meaningVi: 'buổi tập luyện thể dục',
        definitionEn: 'A session of physical exercise.',
        exampleEn: 'A 15-minute morning workout keeps you energetic all day.',
        exampleVi: 'Một bài tập 15 phút buổi sáng giúp bạn tràn đầy sinh lực cả ngày.',
      },
      {
        word: 'hydration',
        phonetic: '/haɪˈdreɪʃn/',
        meaningVi: 'sự cung cấp đủ nước cho cơ thể',
        definitionEn: 'The process of absorbing or providing enough water.',
        exampleEn: 'Drink plenty of clean water to maintain proper hydration.',
        exampleVi: 'Hãy uống nhiều nước lọc để giữ cơ thể luôn đủ nước.',
      },
      {
        word: 'organic',
        phonetic: '/ɔːˈɡænɪk/',
        meaningVi: 'hữu cơ',
        definitionEn: 'Food produced without artificial chemicals.',
        exampleEn: "Buying organic apples is safer for your family's health.",
        exampleVi: 'Mua táo hữu cơ sẽ an toàn hơn cho sức khỏe gia đình bạn.',
      },
      {
        word: 'protein',
        phonetic: '/ˈprəʊtiːn/',
        meaningVi: 'chất đạm',
        definitionEn: 'A nutrient needed to build and repair muscles.',
        exampleEn: 'Eggs and fish are great sources of protein.',
        exampleVi: 'Trứng và cá là nguồn cung cấp chất đạm tuyệt vời.',
      },
      {
        word: 'vitamin',
        phonetic: '/ˈvɪtəmɪn/',
        meaningVi: 'vitamin',
        definitionEn: 'A natural substance essential for good health.',
        exampleEn: 'Oranges are rich in vitamin C.',
        exampleVi: 'Cam rất giàu vitamin C.',
      },
      {
        word: 'fiber',
        phonetic: '/ˈfaɪbər/',
        meaningVi: 'chất xơ',
        definitionEn: 'Plant material that helps digestion.',
        exampleEn: 'Whole grains contain a lot of fiber.',
        exampleVi: 'Ngũ cốc nguyên hạt chứa nhiều chất xơ.',
      },
      {
        word: 'junk food',
        phonetic: '/dʒʌŋk fuːd/',
        meaningVi: 'thức ăn nhanh, không lành mạnh',
        definitionEn: 'Food that is quick to eat but not healthy.',
        exampleEn: 'Eating too much junk food can harm your health.',
        exampleVi: 'Ăn quá nhiều đồ ăn nhanh có thể gây hại cho sức khỏe.',
      },
    ],
  });

  await seedVocabularySet({
    setNumber: 2,
    title: 'Unit 1: My New School - Từ vựng trọng tâm',
    description: 'Đồ dùng học tập, phòng ốc và các môn học mới, chuẩn SGK Global Success.',
    gradeId: gradeByLevel[6].id,
    topicId: topicBySlug.school.id,
    ownerId: teacherMaiAnh.id,
    cards: [
      { word: 'classroom', phonetic: '/ˈklɑːsruːm/', meaningVi: 'phòng học' },
      { word: 'timetable', phonetic: '/ˈtaɪmteɪbl/', meaningVi: 'thời khóa biểu' },
      { word: 'textbook', phonetic: '/ˈtekstbʊk/', meaningVi: 'sách giáo khoa' },
      { word: 'principal', phonetic: '/ˈprɪnsəpl/', meaningVi: 'hiệu trưởng' },
      { word: 'locker', phonetic: '/ˈlɒkər/', meaningVi: 'tủ đồ cá nhân' },
      { word: 'schedule', phonetic: '/ˈʃedjuːl/', meaningVi: 'lịch học' },
    ].map((c) => ({
      ...c,
      exampleEn: `Our ${c.word} is on the second floor.`,
      exampleVi: `${c.meaningVi} của chúng tôi ở tầng hai.`,
    })),
  });

  await seedVocabularySet({
    setNumber: 3,
    title: 'Animal Kingdom: 50 Động vật hoang dã',
    description: 'Từ vựng mô tả động vật tự nhiên, môi trường sống và tập tính sinh học.',
    gradeId: gradeByLevel[7].id,
    topicId: topicBySlug.animals.id,
    ownerId: teacherMinhDuc.id,
    cards: [
      { word: 'mammal', phonetic: '/ˈmæml/', meaningVi: 'động vật có vú' },
      { word: 'habitat', phonetic: '/ˈhæbɪtæt/', meaningVi: 'môi trường sống' },
      { word: 'predator', phonetic: '/ˈpredətər/', meaningVi: 'động vật ăn thịt' },
      { word: 'endangered', phonetic: '/ɪnˈdeɪndʒərd/', meaningVi: 'có nguy cơ tuyệt chủng' },
      { word: 'reptile', phonetic: '/ˈreptaɪl/', meaningVi: 'động vật bò sát' },
      { word: 'camouflage', phonetic: '/ˈkæməflɑːʒ/', meaningVi: 'khả năng ngụy trang' },
    ].map((c) => ({ ...c, exampleEn: `The ${c.word} is a common topic in biology class.` })),
  });

  await seedVocabularySet({
    setNumber: 4,
    title: 'Family & Relatives - Đại gia đình vui vẻ',
    description: 'Cách gọi tên các thành viên họ hàng thân thiết.',
    gradeId: gradeByLevel[6].id,
    topicId: topicBySlug.family.id,
    ownerId: teacherMaiAnh.id,
    cards: [
      { word: 'sibling', phonetic: '/ˈsɪblɪŋ/', meaningVi: 'anh chị em' },
      { word: 'grandparent', phonetic: '/ˈɡrænpeərənt/', meaningVi: 'ông/bà' },
      { word: 'nephew', phonetic: '/ˈnefjuː/', meaningVi: 'cháu trai' },
      { word: 'niece', phonetic: '/niːs/', meaningVi: 'cháu gái' },
      { word: 'cousin', phonetic: '/ˈkʌzn/', meaningVi: 'anh/chị/em họ' },
      { word: 'in-law', phonetic: '/ˈɪn lɔː/', meaningVi: 'người thân bên vợ/chồng' },
    ].map((c) => ({ ...c, exampleEn: `My ${c.word} lives in another city.` })),
  });

  await seedVocabularySet({
    setNumber: 5,
    title: 'Travel & Adventure - Khám phá thế giới',
    description: 'Từ vựng hữu ích tại sân bay, hỏi đường, khách sạn và các địa danh nổi tiếng.',
    gradeId: gradeByLevel[8].id,
    topicId: topicBySlug.travel.id,
    ownerId: teacherMinhDuc.id,
    cards: [
      { word: 'itinerary', phonetic: '/aɪˈtɪnərəri/', meaningVi: 'hành trình du lịch' },
      { word: 'accommodation', phonetic: '/əˌkɒməˈdeɪʃn/', meaningVi: 'nơi lưu trú' },
      { word: 'passport', phonetic: '/ˈpɑːspɔːt/', meaningVi: 'hộ chiếu' },
      { word: 'souvenir', phonetic: '/ˌsuːvəˈnɪər/', meaningVi: 'quà lưu niệm' },
      { word: 'landmark', phonetic: '/ˈlændmɑːk/', meaningVi: 'địa danh nổi tiếng' },
      { word: 'backpack', phonetic: '/ˈbækpæk/', meaningVi: 'túi du lịch' },
    ].map((c) => ({ ...c, exampleEn: `Don't forget your ${c.word} before the trip.` })),
  });

  await seedVocabularySet({
    setNumber: 6,
    title: 'Food & Drinks - Món ngon bốn phương',
    description: 'Tên gọi các món ăn, nguyên liệu nấu nướng và cấu trúc gọi món trong nhà hàng.',
    gradeId: gradeByLevel[7].id,
    topicId: topicBySlug['food-drinks'].id,
    ownerId: teacherHoangMai.id,
    cards: [
      { word: 'appetizer', phonetic: '/ˈæpɪtaɪzər/', meaningVi: 'món khai vị' },
      { word: 'ingredient', phonetic: '/ɪnˈɡriːdiənt/', meaningVi: 'nguyên liệu nấu ăn' },
      { word: 'recipe', phonetic: '/ˈresəpi/', meaningVi: 'công thức nấu ăn' },
      { word: 'beverage', phonetic: '/ˈbevərɪdʒ/', meaningVi: 'đồ uống' },
      { word: 'flavor', phonetic: '/ˈfleɪvər/', meaningVi: 'hương vị' },
    ].map((c) => ({ ...c, exampleEn: `This restaurant is famous for its ${c.word}.` })),
  });

  await seedVocabularySet({
    setNumber: 7,
    title: 'Daily Routines - 30 Hoạt động thường ngày',
    description: 'Mô tả lịch trình một ngày từ sáng tới tối.',
    gradeId: gradeByLevel[6].id,
    topicId: topicBySlug['daily-routines'].id,
    ownerId: teacherMaiAnh.id,
    cards: [
      { word: 'wake up', phonetic: '/weɪk ʌp/', meaningVi: 'thức dậy' },
      { word: 'commute', phonetic: '/kəˈmjuːt/', meaningVi: 'đi lại (đi làm/đi học)' },
      { word: 'chore', phonetic: '/tʃɔːr/', meaningVi: 'việc nhà' },
      { word: 'routine', phonetic: '/ruːˈtiːn/', meaningVi: 'thói quen hàng ngày' },
      { word: 'errand', phonetic: '/ˈerənd/', meaningVi: 'việc lặt vặt cần làm' },
    ].map((c) => ({ ...c, exampleEn: `I always ${c.word} at the same time every day.` })),
  });

  await seedVocabularySet({
    setNumber: 8,
    title: 'Science & Future Tech - Kỳ quan khoa học',
    description: 'Khám phá trí tuệ nhân tạo, năng lượng tái tạo và các phát minh.',
    gradeId: gradeByLevel[8].id,
    topicId: topicBySlug['science-tech'].id,
    ownerId: teacherMinhDuc.id,
    cards: [
      {
        word: 'artificial intelligence',
        phonetic: '/ˌɑːtɪˈfɪʃl ɪnˈtelɪdʒəns/',
        meaningVi: 'trí tuệ nhân tạo',
      },
      { word: 'renewable', phonetic: '/rɪˈnjuːəbl/', meaningVi: 'có thể tái tạo' },
      { word: 'invention', phonetic: '/ɪnˈvenʃn/', meaningVi: 'phát minh' },
      { word: 'robotics', phonetic: '/rəʊˈbɒtɪks/', meaningVi: 'robot học' },
      { word: 'innovation', phonetic: '/ˌɪnəˈveɪʃn/', meaningVi: 'sự đổi mới, cải tiến' },
    ].map((c) => ({ ...c, exampleEn: `Scientists are working on new ${c.word} every year.` })),
  });

  const { set: setExamPrep } = await seedVocabularySet({
    setNumber: 9,
    title: 'Chuyên đề: 100 Từ vựng bứt phá vào 10',
    description:
      'Bộ từ vựng ăn điểm phân loại trong các đề thi tuyển sinh vào lớp 10 THPT công lập.',
    gradeId: gradeByLevel[9].id,
    topicId: topicBySlug['exam-prep-grade10'].id,
    ownerId: teacherTranMaiAnh.id,
    cards: [
      { word: 'achieve', phonetic: '/əˈtʃiːv/', meaningVi: 'đạt được' },
      { word: 'improve', phonetic: '/ɪmˈpruːv/', meaningVi: 'cải thiện' },
      { word: 'essential', phonetic: '/ɪˈsenʃl/', meaningVi: 'thiết yếu, cần thiết' },
      { word: 'significant', phonetic: '/sɪɡˈnɪfɪkənt/', meaningVi: 'quan trọng, đáng kể' },
      { word: 'opportunity', phonetic: '/ˌɒpəˈtjuːnəti/', meaningVi: 'cơ hội' },
      { word: 'challenge', phonetic: '/ˈtʃælɪndʒ/', meaningVi: 'thử thách' },
    ].map((c) => ({ ...c, exampleEn: `It is important to ${c.word} your English every day.` })),
  });

  const { set: setCommunityService } = await seedVocabularySet({
    setNumber: 10,
    title: 'Unit 3: Community Service - Hoạt động vì cộng đồng',
    description: 'Từ vựng về các hoạt động tình nguyện và cộng đồng.',
    gradeId: gradeByLevel[7].id,
    topicId: topicBySlug['community-service'].id,
    ownerId: teacherThuTrang.id,
    cards: [
      { word: 'volunteer', phonetic: '/ˌvɒlənˈtɪər/', meaningVi: 'tình nguyện viên' },
      { word: 'donate', phonetic: '/dəʊˈneɪt/', meaningVi: 'quyên góp, ủng hộ' },
      { word: 'charity', phonetic: '/ˈtʃærəti/', meaningVi: 'hoạt động từ thiện' },
      { word: 'recycle', phonetic: '/riːˈsaɪkl/', meaningVi: 'tái chế' },
      { word: 'community', phonetic: '/kəˈmjuːnəti/', meaningVi: 'cộng đồng' },
    ].map((c) => ({ ...c, exampleEn: `Our class joined a ${c.word} event last weekend.` })),
  });

  const { set: setHobbies, cards: cardsHobbies } = await seedVocabularySet({
    setNumber: 11,
    title: 'Unit 1: Hobbies - Sở thích & Đam mê',
    description: 'Ôn tập bộ từ vựng về sở thích và đam mê cá nhân.',
    gradeId: gradeByLevel[7].id,
    topicId: topicBySlug.hobbies.id,
    ownerId: teacherThuTrang.id,
    cards: [
      { word: 'hobby', phonetic: '/ˈhɒbi/', meaningVi: 'sở thích' },
      { word: 'collect', phonetic: '/kəˈlekt/', meaningVi: 'sưu tầm' },
      { word: 'leisure', phonetic: '/ˈleʒər/', meaningVi: 'thời gian rảnh, giải trí' },
      { word: 'enthusiast', phonetic: '/ɪnˈθjuːziæst/', meaningVi: 'người đam mê' },
      { word: 'skillful', phonetic: '/ˈskɪlfl/', meaningVi: 'khéo tay, có kỹ năng' },
    ].map((c) => ({ ...c, exampleEn: `Reading is my favorite ${c.word}.` })),
  });

  // ---------------------------------------------------------------------
  // 5. Classrooms matching "Lớp học của tôi"
  // ---------------------------------------------------------------------
  console.log('Seeding demo classrooms + memberships...');
  const classroom7A2 = await prisma.classroom.upsert({
    where: { inviteCode: 'ENG7A2' },
    update: {},
    create: {
      name: 'Tiếng Anh 7A2',
      description: `${SCHOOL} • Global Success - Tiếng Anh 7 (Học kỳ 2)`,
      teacherId: teacherThuTrang.id,
      inviteCode: 'ENG7A2',
    },
  });
  const classroomClub = await prisma.classroom.upsert({
    where: { inviteCode: 'SPKCLB7' },
    update: {},
    create: {
      name: 'CLB Tiếng Anh - Khối 7 (English Speaking Club)',
      description: 'Câu lạc bộ nói tiếng Anh dành cho học sinh khối 7.',
      teacherId: teacherDavidMiller.id,
      inviteCode: 'SPKCLB7',
    },
  });
  const classroomHsg = await prisma.classroom.upsert({
    where: { inviteCode: 'HSG7PRO' },
    update: {},
    create: {
      name: 'Lớp Bồi Dưỡng HSG 7',
      description: 'Lớp nâng cao dành cho học sinh giỏi cấp trường, khối 7.',
      teacherId: teacherTranMaiAnh.id,
      inviteCode: 'HSG7PRO',
    },
  });

  for (const classroom of [classroom7A2, classroomClub, classroomHsg]) {
    for (const student of [studentDuyAnh, studentLinhChi, studentMinhKhoi]) {
      await prisma.classroomMember.upsert({
        where: { classroomId_studentId: { classroomId: classroom.id, studentId: student.id } },
        update: {},
        create: { classroomId: classroom.id, studentId: student.id },
      });
    }
  }

  // ---------------------------------------------------------------------
  // 6. Assignments + submissions
  // ---------------------------------------------------------------------
  console.log('Seeding demo assignments + submissions...');
  const hoursFromNow = (h: number) => new Date(Date.now() + h * 60 * 60 * 1000);

  async function upsertAssignment(params: {
    assignmentNumber: number;
    classroomId: string;
    vocabularySetId: string;
    teacherId: string;
    title: string;
    dueAt: Date;
  }) {
    const id = fixedUuid(3, params.assignmentNumber);
    return prisma.assignment.upsert({
      where: { id },
      update: {},
      create: {
        id,
        classroomId: params.classroomId,
        vocabularySetId: params.vocabularySetId,
        teacherId: params.teacherId,
        title: params.title,
        dueAt: params.dueAt,
      },
    });
  }

  async function upsertSubmission(params: {
    assignmentId: string;
    studentId: string;
    status: AssignmentSubmissionStatus;
    score?: number;
    xpAwarded?: boolean;
    startedAt?: Date;
    completedAt?: Date;
  }) {
    return prisma.assignmentSubmission.upsert({
      where: {
        assignmentId_studentId: { assignmentId: params.assignmentId, studentId: params.studentId },
      },
      update: {},
      create: {
        assignmentId: params.assignmentId,
        studentId: params.studentId,
        status: params.status,
        score: params.score,
        xpAwarded: params.xpAwarded ?? false,
        startedAt: params.startedAt,
        completedAt: params.completedAt,
      },
    });
  }

  // Assignment 1: Healthy Living, due soon, Duy Anh in progress.
  const assignment1 = await upsertAssignment({
    assignmentNumber: 1,
    classroomId: classroom7A2.id,
    vocabularySetId: setHealthyLiving.id,
    teacherId: teacherThuTrang.id,
    title: 'Unit 2: Healthy Living - Từ vựng cốt lõi & Quiz kiểm tra',
    dueAt: hoursFromNow(6),
  });
  const submission1DuyAnh = await upsertSubmission({
    assignmentId: assignment1.id,
    studentId: studentDuyAnh.id,
    status: AssignmentSubmissionStatus.IN_PROGRESS,
    startedAt: hoursFromNow(-1),
  });
  await upsertSubmission({
    assignmentId: assignment1.id,
    studentId: studentLinhChi.id,
    status: AssignmentSubmissionStatus.NOT_STARTED,
  });
  await upsertSubmission({
    assignmentId: assignment1.id,
    studentId: studentMinhKhoi.id,
    status: AssignmentSubmissionStatus.NOT_STARTED,
  });

  // Assignment 2: Community Service, due later, not started.
  const assignment2 = await upsertAssignment({
    assignmentNumber: 2,
    classroomId: classroom7A2.id,
    vocabularySetId: setCommunityService.id,
    teacherId: teacherThuTrang.id,
    title: 'Unit 3: Community Service - Từ vựng Hoạt động vì cộng đồng',
    dueAt: hoursFromNow(48),
  });
  for (const student of [studentDuyAnh, studentLinhChi, studentMinhKhoi]) {
    await upsertSubmission({
      assignmentId: assignment2.id,
      studentId: student.id,
      status: AssignmentSubmissionStatus.NOT_STARTED,
    });
  }

  // Assignment 3: Hobbies, already completed by Duy Anh.
  const assignment3 = await upsertAssignment({
    assignmentNumber: 3,
    classroomId: classroom7A2.id,
    vocabularySetId: setHobbies.id,
    teacherId: teacherThuTrang.id,
    title: 'Unit 1: Hobbies - Ôn tập bộ từ vựng Sở thích & Đam mê',
    dueAt: hoursFromNow(-24),
  });
  const submission3DuyAnh = await upsertSubmission({
    assignmentId: assignment3.id,
    studentId: studentDuyAnh.id,
    status: AssignmentSubmissionStatus.COMPLETED,
    score: 100,
    xpAwarded: true,
    startedAt: hoursFromNow(-50),
    completedAt: hoursFromNow(-49),
  });
  await upsertSubmission({
    assignmentId: assignment3.id,
    studentId: studentLinhChi.id,
    status: AssignmentSubmissionStatus.NOT_STARTED,
  });
  await upsertSubmission({
    assignmentId: assignment3.id,
    studentId: studentMinhKhoi.id,
    status: AssignmentSubmissionStatus.NOT_STARTED,
  });

  // Assignment 4 (CLB classroom): partially completed.
  const assignment4 = await upsertAssignment({
    assignmentNumber: 4,
    classroomId: classroomClub.id,
    vocabularySetId: setHealthyLiving.id,
    teacherId: teacherDavidMiller.id,
    title: 'Speaking Practice: Healthy Living Topic',
    dueAt: hoursFromNow(72),
  });
  await upsertSubmission({
    assignmentId: assignment4.id,
    studentId: studentDuyAnh.id,
    status: AssignmentSubmissionStatus.NOT_STARTED,
  });
  await upsertSubmission({
    assignmentId: assignment4.id,
    studentId: studentLinhChi.id,
    status: AssignmentSubmissionStatus.COMPLETED,
    score: 90,
    xpAwarded: true,
    startedAt: hoursFromNow(-5),
    completedAt: hoursFromNow(-4),
  });
  await upsertSubmission({
    assignmentId: assignment4.id,
    studentId: studentMinhKhoi.id,
    status: AssignmentSubmissionStatus.NOT_STARTED,
  });

  // Assignment 5 (HSG classroom): fully completed by all members.
  const assignment5 = await upsertAssignment({
    assignmentNumber: 5,
    classroomId: classroomHsg.id,
    vocabularySetId: setExamPrep.id,
    teacherId: teacherTranMaiAnh.id,
    title: 'Chuyên đề: 100 Từ vựng bứt phá vào 10 - Kiểm tra định kỳ',
    dueAt: hoursFromNow(120),
  });
  const hsgScores: Record<string, number> = {
    [studentDuyAnh.id]: 95,
    [studentLinhChi.id]: 100,
    [studentMinhKhoi.id]: 85,
  };
  for (const student of [studentDuyAnh, studentLinhChi, studentMinhKhoi]) {
    await upsertSubmission({
      assignmentId: assignment5.id,
      studentId: student.id,
      status: AssignmentSubmissionStatus.COMPLETED,
      score: hsgScores[student.id],
      xpAwarded: true,
      startedAt: hoursFromNow(-30),
      completedAt: hoursFromNow(-29),
    });
  }

  // ---------------------------------------------------------------------
  // 7. Quizzes + attempts (Healthy Living in-progress, Hobbies completed)
  // ---------------------------------------------------------------------
  console.log('Seeding demo quizzes + attempts...');
  const cardByWord = (cards: { id: string; word: string }[], word: string) =>
    cards.find((c) => c.word === word)!;

  const quiz1Id = fixedUuid(4, 1);
  await prisma.quiz.upsert({
    where: { id: quiz1Id },
    update: {},
    create: {
      id: quiz1Id,
      title: 'Unit 2: Healthy Living - Kiểm tra từ vựng',
      vocabularySetId: setHealthyLiving.id,
      assignmentId: assignment1.id,
      createdById: teacherThuTrang.id,
      questions: {
        create: [
          {
            vocabularyCardId: cardByWord(cardsHealthyLiving, 'nutrient').id,
            type: QuizQuestionType.MULTIPLE_CHOICE,
            prompt:
              'Which word best describes this healthy eating concept: a substance that provides nourishment for growth?',
            order: 0,
            options: {
              create: [
                { text: 'Calorie', isCorrect: false, order: 0 },
                { text: 'Nutrient', isCorrect: true, order: 1 },
                { text: 'Vegetarian', isCorrect: false, order: 2 },
                { text: 'Allergy', isCorrect: false, order: 3 },
              ],
            },
          },
          {
            vocabularyCardId: cardByWord(cardsHealthyLiving, 'allergy').id,
            type: QuizQuestionType.MULTIPLE_CHOICE,
            prompt:
              'A medical condition that causes you to react badly when you eat a certain food?',
            order: 1,
            options: {
              create: [
                { text: 'Vegetarian', isCorrect: false, order: 0 },
                { text: 'Workout', isCorrect: false, order: 1 },
                { text: 'Hydration', isCorrect: false, order: 2 },
                { text: 'Allergy', isCorrect: true, order: 3 },
              ],
            },
          },
          {
            vocabularyCardId: cardByWord(cardsHealthyLiving, 'balanced diet').id,
            type: QuizQuestionType.MULTIPLE_CHOICE,
            prompt: 'An eating pattern with proper proportions of all food groups is called a...?',
            order: 2,
            options: {
              create: [
                { text: 'Junk food', isCorrect: false, order: 0 },
                { text: 'Balanced diet', isCorrect: true, order: 1 },
                { text: 'Organic', isCorrect: false, order: 2 },
                { text: 'Fiber', isCorrect: false, order: 3 },
              ],
            },
          },
          {
            vocabularyCardId: cardByWord(cardsHealthyLiving, 'calorie').id,
            type: QuizQuestionType.SPELLING,
            prompt: 'Listen and spell: the unit of energy supplied by food.',
            order: 3,
          },
          {
            vocabularyCardId: cardByWord(cardsHealthyLiving, 'workout').id,
            type: QuizQuestionType.SPELLING,
            prompt: 'Spell the word for "a session of physical exercise".',
            order: 4,
          },
        ],
      },
    },
  });
  const quiz1 = await prisma.quiz.findUniqueOrThrow({
    where: { id: quiz1Id },
    include: { questions: { include: { options: true }, orderBy: { order: 'asc' } } },
  });

  const attempt1Id = fixedUuid(7, 1);
  await prisma.quizAttempt.upsert({
    where: { id: attempt1Id },
    update: {},
    create: {
      id: attempt1Id,
      quizId: quiz1.id,
      studentId: studentDuyAnh.id,
      assignmentSubmissionId: submission1DuyAnh.id,
      status: QuizAttemptStatus.IN_PROGRESS,
      totalQuestions: quiz1.questions.length,
      startedAt: hoursFromNow(-1),
    },
  });
  // Duy Anh has answered the first two questions so far (mirrors "progress" state in the mockup).
  for (const question of quiz1.questions.slice(0, 2)) {
    const correctOption = question.options.find((o) => o.isCorrect);
    await prisma.quizAnswer.upsert({
      where: {
        quizAttemptId_quizQuestionId: { quizAttemptId: attempt1Id, quizQuestionId: question.id },
      },
      update: {},
      create: {
        quizAttemptId: attempt1Id,
        quizQuestionId: question.id,
        selectedOptionId: correctOption?.id,
        isCorrect: true,
      },
    });
  }

  const quiz3Id = fixedUuid(4, 3);
  await prisma.quiz.upsert({
    where: { id: quiz3Id },
    update: {},
    create: {
      id: quiz3Id,
      title: 'Unit 1: Hobbies - Kiểm tra từ vựng',
      vocabularySetId: setHobbies.id,
      assignmentId: assignment3.id,
      createdById: teacherThuTrang.id,
      questions: {
        create: cardsHobbies.map((card, index) => ({
          vocabularyCardId: card.id,
          type: QuizQuestionType.MULTIPLE_CHOICE,
          prompt: `Which word means "${card.meaningVi}"?`,
          order: index,
          options: {
            create: cardsHobbies.map((optionCard, optionIndex) => ({
              text: optionCard.word,
              isCorrect: optionCard.id === card.id,
              order: optionIndex,
            })),
          },
        })),
      },
    },
  });
  const quiz3 = await prisma.quiz.findUniqueOrThrow({
    where: { id: quiz3Id },
    include: { questions: { include: { options: true } } },
  });

  const attempt3Id = fixedUuid(7, 3);
  await prisma.quizAttempt.upsert({
    where: { id: attempt3Id },
    update: {},
    create: {
      id: attempt3Id,
      quizId: quiz3.id,
      studentId: studentDuyAnh.id,
      assignmentSubmissionId: submission3DuyAnh.id,
      status: QuizAttemptStatus.SUBMITTED,
      totalQuestions: quiz3.questions.length,
      correctAnswers: quiz3.questions.length,
      score: 100,
      startedAt: hoursFromNow(-50),
      submittedAt: hoursFromNow(-49),
    },
  });
  for (const question of quiz3.questions) {
    const correctOption = question.options.find((o) => o.isCorrect);
    await prisma.quizAnswer.upsert({
      where: {
        quizAttemptId_quizQuestionId: { quizAttemptId: attempt3Id, quizQuestionId: question.id },
      },
      update: {},
      create: {
        quizAttemptId: attempt3Id,
        quizQuestionId: question.id,
        selectedOptionId: correctOption?.id,
        isCorrect: true,
      },
    });
  }

  // ---------------------------------------------------------------------
  // 8. Learning progress, review history & sessions for Duy Anh
  // ---------------------------------------------------------------------
  console.log('Seeding demo learning progress...');
  async function upsertProgress(params: {
    userId: string;
    vocabularyCardId: string;
    status: 'LEARNING' | 'MASTERED';
    correctCount: number;
    incorrectCount: number;
    easeFactor: number;
    intervalDays: number;
    nextReviewAt: Date;
    lastReviewedAt: Date;
  }) {
    return prisma.learningProgress.upsert({
      where: {
        userId_vocabularyCardId: {
          userId: params.userId,
          vocabularyCardId: params.vocabularyCardId,
        },
      },
      update: {},
      create: params,
    });
  }

  const now = new Date();
  const masteredWords = ['calorie', 'balanced diet', 'organic'];
  const learningWords = ['nutrient', 'vegetarian', 'allergy', 'workout', 'hydration'];

  const progressRows = [];
  for (const word of masteredWords) {
    const card = cardByWord(cardsHealthyLiving, word);
    const progress = await upsertProgress({
      userId: studentDuyAnh.id,
      vocabularyCardId: card.id,
      status: 'MASTERED',
      correctCount: 5,
      incorrectCount: 0,
      easeFactor: 2.9,
      intervalDays: 30,
      nextReviewAt: new Date(now.getTime() - 60 * 60 * 1000),
      lastReviewedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
    });
    progressRows.push({ progress, card });
  }
  for (const word of learningWords) {
    const card = cardByWord(cardsHealthyLiving, word);
    const progress = await upsertProgress({
      userId: studentDuyAnh.id,
      vocabularyCardId: card.id,
      status: 'LEARNING',
      correctCount: 1,
      incorrectCount: 1,
      easeFactor: 2.3,
      intervalDays: 1,
      nextReviewAt: new Date(now.getTime() - 30 * 60 * 1000),
      lastReviewedAt: new Date(now.getTime() - 25 * 60 * 60 * 1000),
    });
    progressRows.push({ progress, card });
  }

  console.log('Seeding demo review history...');
  for (const [index, { progress, card }] of progressRows.entries()) {
    await prisma.reviewLog.upsert({
      where: { idempotencyKey: `seed-review-${card.word}` },
      update: {},
      create: {
        userId: studentDuyAnh.id,
        vocabularyCardId: card.id,
        learningProgressId: progress.id,
        result:
          progress.status === 'MASTERED' ? 'CORRECT' : index % 3 === 0 ? 'INCORRECT' : 'CORRECT',
        easeFactorBefore: 2.5,
        easeFactorAfter: progress.easeFactor,
        intervalBefore: 0,
        intervalAfter: progress.intervalDays,
        reviewedAt: progress.lastReviewedAt!,
      },
    });
  }

  console.log('Seeding demo learning sessions...');
  await prisma.learningSession.upsert({
    where: { id: fixedUuid(8, 1) },
    update: {},
    create: {
      id: fixedUuid(8, 1),
      userId: studentDuyAnh.id,
      assignmentId: assignment1.id,
      startedAt: hoursFromNow(-1),
      endedAt: hoursFromNow(-1),
      cardsReviewed: 5,
    },
  });
  await prisma.learningSession.upsert({
    where: { id: fixedUuid(8, 2) },
    update: {},
    create: {
      id: fixedUuid(8, 2),
      userId: studentDuyAnh.id,
      startedAt: new Date(now.getTime() - 25 * 60 * 60 * 1000),
      endedAt: new Date(now.getTime() - 25 * 60 * 60 * 1000 + 8 * 60 * 1000),
      cardsReviewed: 8,
    },
  });

  // ---------------------------------------------------------------------
  // 9. Notifications
  // ---------------------------------------------------------------------
  console.log('Seeding demo notifications...');
  const notificationDefs = [
    {
      n: 1,
      type: NotificationType.ASSIGNMENT_CREATED,
      title: 'New assignment: Unit 2: Healthy Living - Từ vựng cốt lõi & Quiz kiểm tra',
      body: `Due ${assignment1.dueAt?.toISOString()}`,
    },
    {
      n: 2,
      type: NotificationType.ASSIGNMENT_CREATED,
      title: 'New assignment: Unit 3: Community Service - Từ vựng Hoạt động vì cộng đồng',
      body: `Due ${assignment2.dueAt?.toISOString()}`,
    },
    {
      n: 3,
      type: NotificationType.ACHIEVEMENT_UNLOCKED,
      title: 'Achievement unlocked: 7-Day Streak',
      body: 'Practiced for 7 days in a row.',
    },
  ];
  for (const def of notificationDefs) {
    await prisma.notification.upsert({
      where: { id: fixedUuid(9, def.n) },
      update: {},
      create: {
        id: fixedUuid(9, def.n),
        userId: studentDuyAnh.id,
        type: def.type,
        title: def.title,
        body: def.body,
      },
    });
  }

  // ---------------------------------------------------------------------
  // 10. XP, streaks & achievements
  // ---------------------------------------------------------------------
  console.log('Seeding demo XP, streaks & achievements...');
  async function awardXpDemo(
    userId: string,
    amount: number,
    reason: XpReason,
    sourceType: string,
    sourceId: string,
  ) {
    try {
      await prisma.xpTransaction.create({ data: { userId, amount, reason, sourceType, sourceId } });
    } catch {
      return; // already recorded on a previous seed run
    }
    const updated = await prisma.userGamificationProfile.update({
      where: { userId },
      data: { totalXp: { increment: amount } },
    });
    // Mirrors XP_PER_LEVEL in src/gamification/gamification.constants.ts.
    await prisma.userGamificationProfile.update({
      where: { userId },
      data: { level: Math.floor(updated.totalXp / 100) + 1 },
    });
  }

  await awardXpDemo(
    studentDuyAnh.id,
    50,
    XpReason.ASSIGNMENT_COMPLETION,
    'assignment_submission',
    submission3DuyAnh.id,
  );
  await awardXpDemo(studentDuyAnh.id, 50, XpReason.QUIZ_COMPLETION, 'quiz_attempt', attempt3Id);
  const hsgSubmissionDuyAnh = await prisma.assignmentSubmission.findUniqueOrThrow({
    where: {
      assignmentId_studentId: { assignmentId: assignment5.id, studentId: studentDuyAnh.id },
    },
  });
  await awardXpDemo(
    studentDuyAnh.id,
    50,
    XpReason.ASSIGNMENT_COMPLETION,
    'assignment_submission',
    hsgSubmissionDuyAnh.id,
  );

  await prisma.userAchievement.upsert({
    where: {
      userId_achievementId: { userId: studentDuyAnh.id, achievementId: achievementStreak7.id },
    },
    update: {},
    create: { userId: studentDuyAnh.id, achievementId: achievementStreak7.id },
  });
  await awardXpDemo(
    studentDuyAnh.id,
    achievementStreak7.xpReward,
    XpReason.ACHIEVEMENT_UNLOCK,
    'achievement',
    achievementStreak7.id,
  );

  await prisma.userGamificationProfile.update({
    where: { userId: studentDuyAnh.id },
    data: { currentStreak: 7, longestStreak: 7, lastActivityOn: new Date(now.toDateString()) },
  });

  const linhChiSubmissions = await prisma.assignmentSubmission.findMany({
    where: { studentId: studentLinhChi.id, status: AssignmentSubmissionStatus.COMPLETED },
  });
  for (const submission of linhChiSubmissions) {
    await awardXpDemo(
      studentLinhChi.id,
      50,
      XpReason.ASSIGNMENT_COMPLETION,
      'assignment_submission',
      submission.id,
    );
  }
  const minhKhoiSubmissions = await prisma.assignmentSubmission.findMany({
    where: { studentId: studentMinhKhoi.id, status: AssignmentSubmissionStatus.COMPLETED },
  });
  for (const submission of minhKhoiSubmissions) {
    await awardXpDemo(
      studentMinhKhoi.id,
      50,
      XpReason.ASSIGNMENT_COMPLETION,
      'assignment_submission',
      submission.id,
    );
  }

  console.log('Seed complete.');
  console.log('---');
  console.log(`Dev teacher login: ${DEV_TEACHER_EMAIL} / ${DEV_TEACHER_PASSWORD}`);
  console.log(`Dev student login: ${DEV_STUDENT_EMAIL} / ${DEV_STUDENT_PASSWORD}`);
  console.log(`Base classroom invite code: ${baseClassroom.inviteCode}`);
  console.log('---');
  console.log(`Demo password for all demo.* accounts below: ${DEMO_PASSWORD}`);
  console.log(
    'Demo teachers: hoang.mai, thu.trang, david.miller, tran.maianh, mai.anh, minh.duc @stde.local',
  );
  console.log(
    'Demo students: duy.anh, linh.chi, minh.khoi @stde.local  (Duy Anh is the primary demo persona)',
  );
  console.log('Demo admin: admin@stde.local');
  console.log(
    `Demo classrooms: ${classroom7A2.inviteCode} (Tiếng Anh 7A2), ${classroomClub.inviteCode} (CLB), ${classroomHsg.inviteCode} (HSG)`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
