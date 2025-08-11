import React, { useEffect, useState } from "react";
import {
  SafeAreaView, View, Text, TextInput, TouchableOpacity,
  ScrollView, StyleSheet, Modal, Platform, Dimensions
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const users = [
  { username: "student1", password: "1234", type: "student", courses: ["القرآن", "الفقه", "العقيدة"] },
  { username: "teacher1", password: "5678", type: "teacher", teaches: ["العقيدة"], courses: ["الحديث", "العقيدة"] }
];

// بيانات أولية
const defaultData = {
  assignments: {
    "القرآن": ["تلاوة الجزء الأول", "حفظ سورة الفجر"],
    "العقيدة": ["قراءة باب التوحيد", "بحث عن الإيمان"],
  },
  summaries: {
    "القرآن": ["ملخص فضل سورة البقرة", "ملخص أحكام التجويد"],
    "العقيدة": ["ملخص أنواع التوحيد"],
  },
  grades: {
    "القرآن": [{ task: "تلاوة الجزء الأول", grade: 9 }],
    "العقيدة": [{ task: "بحث عن الإيمان", grade: 8 }],
  },
  // جديد: تسليمات الطلبة لكل مادة
  submissions: {
    "القرآن": { assignments: [], summaries: [] },
    "العقيدة": { assignments: [], summaries: [] },
    "الفقه": { assignments: [], summaries: [] },
    "الحديث": { assignments: [], summaries: [] },
  }
};

const STORAGE_KEY = "madressa-data-v2";
const { width } = Dimensions.get("window");

export default function App() {
  const [login, setLogin] = useState({ username: "", password: "" });
  const [user, setUser] = useState(null);
  const [page, setPage] = useState("login");
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [tab, setTab] = useState("الواجبات");
  const [data, setData] = useState(defaultData);

  // تحميل/تهيئة البيانات
  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (saved) setData(JSON.parse(saved));
      else await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(defaultData));
    })();
  }, []);
  const saveData = async (next) => {
    setData(next);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const handleLogin = () => {
    const found = users.find(u => u.username === login.username && u.password === login.password);
    if (found) { setUser(found); setPage("dashboard"); }
    else alert("بيانات الدخول غير صحيحة");
  };

  // شاشة الدخول (مرنة العرض)
  if (page === "login") {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.centerWrap}>
          <View style={styles.card}>
            <Text style={styles.title}>تسجيل الدخول</Text>
            <TextInput
              placeholder="اسم المستخدم أو الرقم"
              style={styles.input}
              value={login.username}
              onChangeText={v => setLogin({ ...login, username: v })}
              textAlign="right"
              autoCapitalize="none"
            />
            <TextInput
              placeholder="كلمة المرور"
              style={styles.input}
              secureTextEntry
              value={login.password}
              onChangeText={v => setLogin({ ...login, password: v })}
              textAlign="right"
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin}>
              <Text style={styles.primaryBtnText}>دخول</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // لوحة المواد
  if (page === "dashboard" && user) {
    const studentCourses = user.courses || [];
    const teacherCourses = user.teaches || [];
    return (
      <SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={styles.welcome}>مرحبًا {user.username}</Text>

          {!!studentCourses.length && (
            <Section title="موادك الدراسية:">
              <View style={styles.grid}>
                {studentCourses.map((c) => (
                  <SubjectCard key={c} name={c} role="student" onPress={() => {
                    setSelectedSubject({ name: c, mode: "student" });
                    setTab("الواجبات");
                    setPage("subject");
                  }}/>
                ))}
              </View>
            </Section>
          )}

          {!!teacherCourses.length && (
            <Section title="موادك التي تدرّسها:">
              <View style={styles.grid}>
                {teacherCourses.map((c) => (
                  <SubjectCard key={c} name={c} role="teacher" onPress={() => {
                    setSelectedSubject({ name: c, mode: "teacher" });
                    setTab("الواجبات");
                    setPage("subject");
                  }}/>
                ))}
              </View>
            </Section>
          )}

          <TouchableOpacity style={styles.linkBtn}
            onPress={() => { setUser(null); setLogin({ username: "", password: "" }); setPage("login"); }}>
            <Text style={styles.linkText}>تسجيل خروج</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // صفحة المادة
  if (page === "subject" && selectedSubject) {
    const s = selectedSubject.name;
    const assignments = data.assignments[s] || [];
    const summaries = data.summaries[s] || [];
    const grades = data.grades[s] || [];
    const submissions = data.submissions[s] || { assignments: [], summaries: [] };

    return (
      <SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.container}>
          <TouchableOpacity onPress={() => setPage("dashboard")}><Text style={styles.back}>⬅ رجوع</Text></TouchableOpacity>
          <Text style={styles.subjectTitle}>
            مادة: {s} <Text style={styles.roleNote}>({selectedSubject.mode === "teacher" ? "كأستاذ" : "كتلميذ"})</Text>
          </Text>

          <View style={styles.tabsRow}>
            {["الواجبات", "الملخصات", "العلامات"].map(t => (
              <Tab key={t} active={tab===t} label={t} onPress={() => setTab(t)} />
            ))}
          </View>

          <View style={styles.card}>
            {tab === "الواجبات" && (
              selectedSubject.mode === "teacher" ? (
                <TeacherAssignments
                  list={assignments}
                  studentSubmissions={submissions.assignments}
                  onAdd={async (text) => {
                    const next = { ...data };
                    next.assignments[s] = [...assignments, text];
                    await saveData(next);
                  }}
                />
              ) : (
                <StudentAssignments
                  list={assignments}
                  onSubmit={async (text) => {
                    const next = { ...data };
                    const sub = next.submissions[s] || { assignments: [], summaries: [] };
                    sub.assignments = [...sub.assignments, { by: login.username, text }];
                    next.submissions[s] = sub;
                    await saveData(next);
                  }}
                />
              )
            )}

            {tab === "الملخصات" && (
              selectedSubject.mode === "teacher" ? (
                <TeacherSummaries
                  list={summaries}
                  studentSubmissions={submissions.summaries}
                  onAdd={async (text) => {
                    const next = { ...data };
                    next.summaries[s] = [...summaries, text];
                    await saveData(next);
                  }}
                />
              ) : (
                <StudentSummaries
                  list={summaries}
                  onSubmit={async (text) => {
                    const next = { ...data };
                    const sub = next.submissions[s] || { assignments: [], summaries: [] };
                    sub.summaries = [...sub.summaries, { by: login.username, text }];
                    next.submissions[s] = sub;
                    await saveData(next);
                  }}
                />
              )
            )}

            {tab === "العلامات" && (
              selectedSubject.mode === "teacher" ? (
                <TeacherGrades
                  list={grades}
                  onAdd={async ({ task, grade }) => {
                    const next = { ...data };
                    next.grades[s] = [...grades, { task, grade: Number(grade) }];
                    await saveData(next);
                  }}
                />
              ) : (
                <StudentGrades list={grades} />
              )
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return null;
}

/* ==== أجزاء واجهة قابلة لإعادة الاستخدام ==== */
function Section({ title, children }) {
  return (
    <View style={{ marginBottom: 18 }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}
function SubjectCard({ name, role, onPress }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.subjectCard}>
      <Text style={styles.subjectName}>{name}</Text>
      <View style={styles.chipsRow}>
        <Chip>الواجبات</Chip><Chip>الملخصات</Chip><Chip>العلامات</Chip>
      </View>
      <Text style={styles.roleText}>{role === "teacher" ? "كأستاذ" : "كتلميذ"}</Text>
    </TouchableOpacity>
  );
}
const Chip = ({ children }) => (
  <View style={styles.chip}><Text style={{ color: "#fff", fontWeight: "bold" }}>{String(children)[0]}</Text></View>
);
const Tab = ({ active, label, onPress }) => (
  <TouchableOpacity onPress={onPress} style={[styles.tab, active && styles.tabActive]}>
    <Text style={[styles.tabText, active && { color: "#fff" }]}>{label}</Text>
  </TouchableOpacity>
);

/* ==== تبويب الواجبات ==== */
function StudentAssignments({ list, onSubmit }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  return (
    <View>
      <Text style={styles.subTitle}>الواجبات المطلوبة:</Text>
      {list.length ? list.map((a,i)=>(<Text key={i} style={styles.item}>• {a}</Text>)) : <Text>لا يوجد واجبات</Text>}
      <TouchableOpacity style={styles.ghostBtn} onPress={()=>setOpen(true)}><Text style={{color:"#276ecf"}}>تسليم واجب</Text></TouchableOpacity>

      <Modal transparent visible={open} animationType="fade">
        <View style={styles.overlay}><View style={styles.modal}>
          <Text style={styles.modalTitle}>تسليم واجب</Text>
          <TextInput style={styles.modalInput} placeholder="اكتب تسليمك هنا" textAlign="right" value={text} onChangeText={setText} />
          <View style={styles.modalRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={()=>setOpen(false)}><Text>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={async()=>{ if(text.trim()){ await onSubmit(text.trim()); setText(""); setOpen(false);} }}><Text style={{color:"#fff"}}>إرسال</Text></TouchableOpacity>
          </View>
        </View></View>
      </Modal>
    </View>
  );
}
function TeacherAssignments({ list, onAdd, studentSubmissions }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  return (
    <View>
      <Text style={styles.subTitle}>الواجبات المدرجة:</Text>
      {list.length ? list.map((a,i)=>(<Text key={i} style={styles.item}>• {a}</Text>)) : <Text>لا يوجد واجبات</Text>}
      <TouchableOpacity style={styles.primaryBtn} onPress={()=>setOpen(true)}><Text style={styles.primaryBtnText}>إضافة واجب جديد</Text></TouchableOpacity>

      {!!studentSubmissions?.length && (
        <>
          <Text style={[styles.subTitle,{marginTop:14}]}>تسليمات الطلبة:</Text>
          {studentSubmissions.map((s,i)=>(
            <Text key={i} style={styles.item}>• {s.by}: {s.text}</Text>
          ))}
        </>
      )}

      <Modal transparent visible={open} animationType="fade">
        <View style={styles.overlay}><View style={styles.modal}>
          <Text style={styles.modalTitle}>إضافة واجب</Text>
          <TextInput style={styles.modalInput} placeholder="نص الواجب" textAlign="right" value={text} onChangeText={setText} />
          <View style={styles.modalRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={()=>setOpen(false)}><Text>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={async()=>{ if(text.trim()){ await onAdd(text.trim()); setText(""); setOpen(false);} }}><Text style={{color:"#fff"}}>حفظ</Text></TouchableOpacity>
          </View>
        </View></View>
      </Modal>
    </View>
  );
}

/* ==== تبويب الملخصات ==== */
function StudentSummaries({ list, onSubmit }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  return (
    <View>
      <Text style={styles.subTitle}>الملخصات المتوفرة:</Text>
      {list.length ? list.map((s,i)=>(<Text key={i} style={styles.item}>• {s}</Text>)) : <Text>لا يوجد ملخصات</Text>}
      <TouchableOpacity style={styles.ghostBtn} onPress={()=>setOpen(true)}><Text style={{color:"#276ecf"}}>رفع ملخص</Text></TouchableOpacity>

      <Modal transparent visible={open} animationType="fade">
        <View style={styles.overlay}><View style={styles.modal}>
          <Text style={styles.modalTitle}>رفع ملخص</Text>
          <TextInput style={styles.modalInput} placeholder="عنوان/نص الملخص" textAlign="right" value={text} onChangeText={setText} />
          <View style={styles.modalRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={()=>setOpen(false)}><Text>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={async()=>{ if(text.trim()){ await onSubmit(text.trim()); setText(""); setOpen(false);} }}><Text style={{color:"#fff"}}>إرسال</Text></TouchableOpacity>
          </View>
        </View></View>
      </Modal>
    </View>
  );
}
function TeacherSummaries({ list, onAdd, studentSubmissions }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  return (
    <View>
      <Text style={styles.subTitle}>ملخصات المادة:</Text>
      {list.length ? list.map((s,i)=>(<Text key={i} style={styles.item}>• {s}</Text>)) : <Text>لا يوجد ملخصات</Text>}
      <TouchableOpacity style={styles.primaryBtn} onPress={()=>setOpen(true)}><Text style={styles.primaryBtnText}>إضافة ملخص</Text></TouchableOpacity>

      {!!studentSubmissions?.length && (
        <>
          <Text style={[styles.subTitle,{marginTop:14}]}>ملخصات مقدَّمة من الطلبة:</Text>
          {studentSubmissions.map((s,i)=>(
            <Text key={i} style={styles.item}>• {s.by}: {s.text}</Text>
          ))}
        </>
      )}

      <Modal transparent visible={open} animationType="fade">
        <View style={styles.overlay}><View style={styles.modal}>
          <Text style={styles.modalTitle}>إضافة ملخص</Text>
          <TextInput style={styles.modalInput} placeholder="عنوان الملخص" textAlign="right" value={text} onChangeText={setText} />
          <View style={styles.modalRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={()=>setOpen(false)}><Text>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={async()=>{ if(text.trim()){ await onAdd(text.trim()); setText(""); setOpen(false);} }}><Text style={{color:"#fff"}}>حفظ</Text></TouchableOpacity>
          </View>
        </View></View>
      </Modal>
    </View>
  );
}

/* ==== تبويب العلامات ==== */
function StudentGrades({ list }) {
  return (
    <View>
      <Text style={styles.subTitle}>علاماتك:</Text>
      {list.length ? list.map((g,i)=>(
        <Text key={i} style={styles.item}>{g.task}: <Text style={{color:"#276ecf", fontWeight:"bold"}}>{g.grade} / 10</Text></Text>
      )) : <Text>لا توجد علامات بعد.</Text>}
    </View>
  );
}
function TeacherGrades({ list, onAdd }) {
  const [open, setOpen] = useState(false);
  const [task, setTask] = useState("");
  const [grade, setGrade] = useState("");
  return (
    <View>
      <Text style={styles.subTitle}>علامات الطلبة:</Text>
      {list.length ? list.map((g,i)=>(
        <Text key={i} style={styles.item}>{g.task}: <Text style={{color:"#276ecf", fontWeight:"bold"}}>{g.grade} / 10</Text></Text>
      )) : <Text>لا توجد علامات بعد.</Text>}
      <TouchableOpacity style={styles.primaryBtn} onPress={()=>setOpen(true)}><Text style={styles.primaryBtnText}>إضافة علامة</Text></TouchableOpacity>

      <Modal transparent visible={open} animationType="fade">
        <View style={styles.overlay}><View style={styles.modal}>
          <Text style={styles.modalTitle}>إضافة علامة</Text>
          <TextInput style={styles.modalInput} placeholder="اسم المهمة" textAlign="right" value={task} onChangeText={setTask} />
          <TextInput style={styles.modalInput} placeholder="العلامة (0-10)" keyboardType="numeric" value={grade} onChangeText={setGrade} />
          <View style={styles.modalRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={()=>setOpen(false)}><Text>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={async()=>{ const g=Number(grade); if(task.trim() && !isNaN(g)){ await onAdd({task:task.trim(), grade:g}); setTask(""); setGrade(""); setOpen(false);} }}><Text style={{color:"#fff"}}>حفظ</Text></TouchableOpacity>
          </View>
        </View></View>
      </Modal>
    </View>
  );
}

/* ==== أنماط مرنة لكل الشاشات ==== */
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#e6f0fa" },
  container: { padding: 16 },
  centerWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  // بطاقة عامة مرنة (العرض نسبة للشاشة مع حد أقصى)
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    width: "100%",
    maxWidth: 520,             // ممتاز للتابلت أيضًا
    alignSelf: "center",
    elevation: 3,
    ...Platform.select({ ios: { shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 8 }})
  },

  title: { fontSize: 22, fontWeight: "bold", textAlign: "center", marginBottom: 12 },
  input: {
    backgroundColor: "#f3f8fc", borderColor: "#c5d3ea", borderWidth: 1,
    paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, marginBottom: 10
  },
  primaryBtn: { backgroundColor: "#276ecf", paddingVertical: 12, borderRadius: 10, alignItems: "center", marginTop: 8 },
  primaryBtnText: { color: "#fff", fontWeight: "bold" },
  linkBtn: { alignSelf: "center", marginTop: 20 },
  linkText: { color: "#6b7280", textDecorationLine: "underline" },

  welcome: { fontSize: 20, fontWeight: "bold", textAlign: "right", marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: "bold", marginBottom: 8, textAlign: "right" },

  // شبكة مرنة لبطاقات المواد: عمودين على الشاشات الواسعة وعمود على الشاشات الضيقة
  grid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    justifyContent: width > 420 ? "flex-start" : "space-between",
    gap: 10
  },
  subjectCard: {
    backgroundColor: "#fff", borderRadius: 16, padding: 14, elevation: 2,
    width: width > 420 ? (width - 16*2 - 10*2) / 2 : "48%", // عمودين عند الاتساع وإلا عرض نصف تقريبًا
    minWidth: 150, marginBottom: 10, alignItems: "center"
  },
  subjectName: { fontSize: 18, fontWeight: "bold", marginBottom: 6 },
  chipsRow: { flexDirection: "row", justifyContent: "center" },
  chip: { backgroundColor: "#7fa7df", borderRadius: 999, width: 34, height: 34, alignItems: "center", justifyContent: "center", marginHorizontal: 3 },
  roleText: { color: "#99a3b5", marginTop: 4 },

  back: { color: "#8a8a8a", marginBottom: 10 },
  subjectTitle: { fontSize: 18, fontWeight: "bold", textAlign: "right", marginBottom: 8 },
  roleNote: { fontSize: 14, color: "#9eb6d6" },

  tabsRow: { flexDirection: "row-reverse", marginBottom: 10, alignSelf: "flex-end" },
  tab: { backgroundColor: "#fff", borderRadius: 12, paddingVertical: 8, paddingHorizontal: 16, borderWidth: 1, borderColor: "#b2c5e1", marginLeft: 8 },
  tabActive: { backgroundColor: "#276ecf", borderColor: "#276ecf" },
  tabText: { color: "#276ecf", fontWeight: "600" },

  subTitle: { fontSize: 16, fontWeight: "bold", marginBottom: 6, textAlign: "right" },
  item: { textAlign: "right", fontSize: 15, marginBottom: 4 },

  ghostBtn: { backgroundColor: "#deebfc", paddingVertical: 10, borderRadius: 8, marginTop: 12, alignItems: "center" },

  // Modal
  overlay: { flex:1, backgroundColor:"rgba(0,0,0,0.25)", alignItems:"center", justifyContent:"center", padding:16 },
  modal: { backgroundColor:"#fff", borderRadius:14, padding:14, width:"100%", maxWidth:520 },
  modalTitle: { fontSize:16, fontWeight:"bold", textAlign:"right", marginBottom:8 },
  modalInput: { backgroundColor:"#f2f6fb", borderWidth:1, borderColor:"#cfe0f3", borderRadius:10, padding:10, marginBottom:10, textAlign:"right" },
  modalRow: { flexDirection:"row", justifyContent:"space-between" },
  cancelBtn: { backgroundColor:"#e9eef7", paddingVertical:10, paddingHorizontal:16, borderRadius:10 },
  saveBtn: { backgroundColor:"#276ecf", paddingVertical:10, paddingHorizontal:16, borderRadius:10 }
});