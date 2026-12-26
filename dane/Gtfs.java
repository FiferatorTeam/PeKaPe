
import java.io.*;
import java.util.*;
import java.util.zip.*;

/** Przerabia plik GTFS (cała Polska, ok. 30 dni) na mały plik JSON na dziś i wczoraj. */
public final class Gtfs {
    public interface Progress { void step(String text); }

    static final class Csv implements Closeable {
        final BufferedReader r; final Map<String, Integer> h = new HashMap<String, Integer>(); String raw; String[] c;
        Csv(ZipFile z, String name) throws IOException {
            ZipEntry e = z.getEntry(name);
            if (e == null) { r = null; return; }
            r = new BufferedReader(new InputStreamReader(z.getInputStream(e), "UTF-8"), 1 << 16);
            String l = r.readLine();
            if (l == null) return;
            if (l.length() > 0 && l.charAt(0) == '\uFEFF') l = l.substring(1);
            String[] p = split(l);
            for (int i = 0; i < p.length; i++) h.put(p[i].trim(), i);
        }
        boolean line() throws IOException {
            if (r == null) return false;
            do { raw = r.readLine(); if (raw == null) return false; } while (raw.length() == 0);
            // cudzysłów otwarty = pole z podziałem wiersza
            while (quotes(raw) % 2 != 0) { String n = r.readLine(); if (n == null) break; raw = raw + " " + n; }
            return true;
        }
        void parse() { c = split(raw); }
        boolean next() throws IOException { if (!line()) return false; parse(); return true; }
        String key(String col) {
            Integer i = h.get(col);
            if (i != null && i == 0 && raw.length() > 0 && raw.charAt(0) != '"') {
                int k = raw.indexOf(','); return k < 0 ? raw : raw.substring(0, k);
            }
            parse(); return g(col);
        }
        String g(String col) { Integer i = h.get(col); return i == null || i >= c.length ? "" : c[i]; }
        public void close() throws IOException { if (r != null) r.close(); }
        static int quotes(String s) { int n = 0; for (int i = s.indexOf('"'); i >= 0; i = s.indexOf('"', i + 1)) n++; return n; }
        static String[] split(String l) {
            ArrayList<String> o = new ArrayList<String>(20);
            if (l.indexOf('"') < 0) {
                int a = 0, k;
                while ((k = l.indexOf(',', a)) >= 0) { o.add(l.substring(a, k)); a = k + 1; }
                o.add(l.substring(a));
            } else {
                StringBuilder b = new StringBuilder(); boolean q = false;
                for (int i = 0; i < l.length(); i++) {
                    char ch = l.charAt(i);
                    if (q) {
                        if (ch == '"') { if (i + 1 < l.length() && l.charAt(i + 1) == '"') { b.append('"'); i++; } else q = false; }
                        else b.append(ch);
                    } else if (ch == '"') q = true;
                    else if (ch == ',') { o.add(b.toString()); b.setLength(0); }
                    else b.append(ch);
                }
                o.add(b.toString());
            }
            return o.toArray(new String[0]);
        }
    }

    static final class St { int seq, stop, arr, dep; float dist; String plat, track; }
    static final class Trip { String id, route, name, head, cat, shape, veh, plk; int mask; ArrayList<St> st = new ArrayList<St>(); }
    static final class Pts { float[] a = new float[192]; int n; int[] q = new int[64];
        void add(float la, float lo, float d, int s) {
            if (n * 3 + 3 > a.length) a = Arrays.copyOf(a, a.length * 2);
            if (n + 1 > q.length) q = Arrays.copyOf(q, q.length * 2);
            a[n * 3] = la; a[n * 3 + 1] = lo; a[n * 3 + 2] = d; q[n++] = s; } }

    static int secs(String t) {
        String[] p = t.trim().split(":");
        if (p.length < 2) return -1;
        return Integer.parseInt(p[0]) * 3600 + Integer.parseInt(p[1]) * 60 + (p.length > 2 ? Integer.parseInt(p[2]) : 0);
    }
    static float f(String s) { try { return s.length() == 0 ? Float.NaN : Float.parseFloat(s); } catch (NumberFormatException e) { return Float.NaN; } }
    static int in(String s) { try { return Integer.parseInt(s.trim()); } catch (NumberFormatException e) { return 0; } }

    /** Zwraca liczbę pociągów na dziś (0 = plik nie obejmuje tej daty). */
    public static int build(File zip, File out, String today, String prev, Progress pr) throws IOException {
        ZipFile z = new ZipFile(zip);
        try {
            pr.step("Sprawdzam kalendarz kursowania…");
            Map<String, Integer> svc = new HashMap<String, Integer>();
            Csv c = new Csv(z, "calendar_dates.txt");
            while (c.next()) {
                if (!"1".equals(c.g("exception_type"))) continue;
                String d = c.g("date"); int m = d.equals(today) ? 1 : d.equals(prev) ? 2 : 0;
                if (m == 0) continue;
                String s = c.g("service_id"); Integer o = svc.get(s); svc.put(s, (o == null ? 0 : o) | m);
            }
            c.close();

            Map<String, String> ag = new LinkedHashMap<String, String>();
            c = new Csv(z, "agency.txt"); while (c.next()) ag.put(c.g("agency_id"), c.g("agency_name")); c.close();
            Map<String, String[]> routes = new HashMap<String, String[]>();
            c = new Csv(z, "routes.txt");
            while (c.next()) routes.put(c.g("route_id"), new String[]{c.g("agency_id"), c.g("route_short_name"), c.g("route_type"), c.g("route_color")});
            c.close();

            pr.step("Wybieram dzisiejsze pociągi…");
            Map<String, Trip> trips = new LinkedHashMap<String, Trip>();
            Map<String, Pts> shapes = new LinkedHashMap<String, Pts>();
            Set<String> veh = new HashSet<String>(); int todayCount = 0;
            c = new Csv(z, "trips.txt");
            while (c.next()) {
                Integer m = svc.get(c.g("service_id")); if (m == null) continue;
                String[] r = routes.get(c.g("route_id")); if (r == null || !isRail(r[2])) continue;
                Trip t = new Trip(); t.id = c.g("trip_id"); t.route = c.g("route_id"); t.name = c.g("trip_short_name");
                t.plk = c.g("plk_train_number"); t.head = c.g("trip_headsign"); t.cat = c.g("plk_category_code"); t.shape = c.g("shape_id");
                t.veh = c.g("vehicle_category_id"); t.mask = m; trips.put(t.id, t);
                if ((m & 1) != 0) todayCount++;
                if (t.shape.length() > 0) shapes.put(t.shape, new Pts());
                if (t.veh.length() > 0) veh.add(t.veh);
            }
            c.close();
            if (todayCount == 0) return 0;

            Map<String, Integer> sidx = new HashMap<String, Integer>(); ArrayList<String[]> stops = new ArrayList<String[]>();
            c = new Csv(z, "stops.txt");
            while (c.next()) { sidx.put(c.g("stop_id"), stops.size()); stops.add(new String[]{c.g("stop_name"), c.g("stop_lat"), c.g("stop_lon"), c.g("platform_code")}); }
            c.close();

            pr.step("Wczytuję godziny na stacjach…");
            Map<String, String> pool = new HashMap<String, String>();
            c = new Csv(z, "stop_times.txt");
            while (c.line()) {
                Trip t = trips.get(c.key("trip_id")); if (t == null) continue;
                c.parse(); Integer si = sidx.get(c.g("stop_id")); if (si == null) continue;
                St s = new St(); s.seq = in(c.g("stop_sequence")); s.stop = si;
                s.arr = secs(c.g("arrival_time")); s.dep = secs(c.g("departure_time"));
                if (s.arr < 0) s.arr = s.dep; if (s.dep < 0) s.dep = s.arr; if (s.dep < 0) continue;
                s.dist = f(c.g("shape_dist_traveled")); s.plat = pool(pool, c.g("platform")); s.track = pool(pool, c.g("track"));
                t.st.add(s);
            }
            c.close();
            for (Trip t : trips.values()) Collections.sort(t.st, new Comparator<St>() { public int compare(St a, St b) { return a.seq < b.seq ? -1 : a.seq == b.seq ? 0 : 1; } });

            pr.step("Wczytuję przebieg torów…");
            c = new Csv(z, "shapes.txt");
            while (c.line()) {
                Pts p = shapes.get(c.key("shape_id")); if (p == null) continue;
                c.parse(); p.add(f(c.g("shape_pt_lat")), f(c.g("shape_pt_lon")), f(c.g("shape_dist_traveled")), in(c.g("shape_pt_sequence")));
            }
            c.close();

            pr.step("Wczytuję składy wagonów…");
            Map<String, ArrayList<String[]>> kids = new HashMap<String, ArrayList<String[]>>(); Set<String> need = new HashSet<String>(veh);
            c = new Csv(z, "vehicle_couplings.txt");
            while (c.next()) {
                String p = c.g("parent_id"); if (!veh.contains(p)) continue;
                ArrayList<String[]> l = kids.get(p); if (l == null) kids.put(p, l = new ArrayList<String[]>());
                l.add(new String[]{c.g("child_id"), c.g("child_sequence"), c.g("child_label")}); need.add(c.g("child_id"));
            }
            c.close();
            Map<String, String> cat = new HashMap<String, String>();
            c = new Csv(z, "vehicle_categories.txt");
            while (c.next()) {
                String id = c.g("vehicle_category_id"); if (!need.contains(id)) continue;
                StringBuilder b = new StringBuilder();
                flag(b, c, "wheelchair_boarding", 'w'); flag(b, c, "bike_boarding", 'b'); flag(b, c, "ac_availability", 'k');
                flag(b, c, "wifi_availability", 'i'); flag(b, c, "dining_availability", 'd'); flag(b, c, "quiet_zone_availability", 'q');
                flag(b, c, "child_zone_availability", 'c'); flag(b, c, "has_couchette", 'u'); flag(b, c, "has_sleeping_rooms", 's');
                flag(b, c, "mandatory_seat_reservation", 'r'); flag(b, c, "vending_machine_availability", 'v');
                cat.put(id, str(c.g("vehicle_type")) + "," + str(c.g("carriage_class")) + "," + str(b.toString()));
            }
            c.close();

            pr.step("Zapisuję dane na dziś…");
            File tmp = new File(out.getPath() + ".tmp");
            Writer w = new BufferedWriter(new OutputStreamWriter(new FileOutputStream(tmp), "UTF-8"), 1 << 16);
            w.write("{\"date\":\"" + today + "\",\"prev\":\"" + prev + "\",\"ag\":{"); String sep = "";
            for (Map.Entry<String, String> e : ag.entrySet()) { w.write(sep + str(e.getKey()) + ":" + str(e.getValue())); sep = ","; }
            int[] map = new int[stops.size()]; Arrays.fill(map, -1); int ns = 0; sep = "";
            w.write("},\"stops\":[");
            for (Trip t : trips.values()) for (St s : t.st) if (map[s.stop] < 0) {
                map[s.stop] = ns++; String[] x = stops.get(s.stop);
                w.write(sep + "[" + str(x[0]) + "," + num(f(x[1]), 5) + "," + num(f(x[2]), 5) + "]"); sep = ",";
            }
            w.write("],\"shapes\":["); sep = ""; Map<String, Integer> shi = new HashMap<String, Integer>(); int k = 0;
            for (Map.Entry<String, Pts> e : shapes.entrySet()) { shi.put(e.getKey(), k++); w.write(sep); shape(w, e.getValue()); sep = ","; }
            w.write("],\"veh\":{"); sep = "";
            for (String v : veh) {
                if (!cat.containsKey(v)) continue;
                w.write(sep + str(v) + ":[" + cat.get(v) + ",["); sep = ",";
                ArrayList<String[]> l = kids.get(v);
                if (l != null) {
                    Collections.sort(l, new Comparator<String[]>() { public int compare(String[] a, String[] b) { return in(a[1]) - in(b[1]); } });
                    String s2 = ""; for (String[] x : l) { String q = cat.get(x[0]); w.write(s2 + "[" + str(x[2]) + "," + (q == null ? "\"\",\"\",\"\"" : q) + "]"); s2 = ","; }
                }
                w.write("]]");
            }
            w.write("},\"trips\":["); sep = "";
            for (Trip t : trips.values()) {
                if (t.st.size() < 2) continue;
                if (t.mask == 2 && t.st.get(t.st.size() - 1).arr < 79200) continue; // wczorajsze, które nie dojadą do dziś (zapas 2 h na opóźnienia)
                String[] r = routes.get(t.route); Integer sh = shi.get(t.shape);
                w.write(sep + "[" + str(t.id) + "," + t.mask + "," + str(r[0]) + "," + str(r[1]) + "," + str(t.name) + "," + str(t.head) + "," + str(t.cat) + "," + (sh == null ? -1 : sh) + "," + str(t.veh) + ",["); sep = ",";
                String s2 = "";
                for (St s : t.st) { w.write(s2 + s.seq + "," + map[s.stop] + "," + s.arr + "," + s.dep + "," + (Float.isNaN(s.dist) ? "-1" : num(s.dist, 2)) + "," + str(s.plat) + "," + str(s.track)); s2 = ","; }
                w.write("]," + str(t.plk) + "]");
            }
            w.write("]}"); w.close();
            if (out.exists() && !out.delete()) throw new IOException("Nie mogę zapisać danych");
            if (!tmp.renameTo(out)) throw new IOException("Nie mogę zapisać danych");
            return todayCount;
        } finally { z.close(); }
    }

    public static String info(File zip, String col) {
        try { ZipFile z = new ZipFile(zip); try { Csv c = new Csv(z, "feed_info.txt"); String v = c.next() ? c.g(col) : ""; c.close(); return v; } finally { z.close(); } } catch (Exception e) { return ""; }
    }
    static boolean isRail(String t) { int n = in(t); return n == 2 || (n >= 100 && n < 200); }
    static String pool(Map<String, String> p, String s) { String o = p.get(s); if (o == null) { p.put(s, s); o = s; } return o; }
    static void flag(StringBuilder b, Csv c, String col, char x) { if ("1".equals(c.g(col))) b.append(x); }
    static String num(float v, int d) {
        if (Float.isNaN(v)) return "0"; double m = Math.pow(10, d); double r = Math.round(v * m) / m;
        return r == Math.rint(r) ? Long.toString((long) r) : Double.toString(r);
    }
    static String str(String s) {
        StringBuilder b = new StringBuilder(s.length() + 2).append('"');
        for (int i = 0; i < s.length(); i++) { char ch = s.charAt(i);
            if (ch == '"' || ch == '\\') b.append('\\').append(ch); else if (ch < 32) b.append(' '); else b.append(ch); }
        return b.append('"').toString();
    }

    /** Uproszczenie linii (ok. 20 m), zapis różnicowy: szer.*1e5, dł.*1e5, km*100. */
    static void shape(Writer w, Pts p) throws IOException {
        int n = p.n; final int[] q = p.q; float[] a = p.a; boolean sorted = true;
        for (int i = 1; i < n; i++) if (q[i] < q[i - 1]) { sorted = false; break; }
        if (!sorted) {
            Integer[] o = new Integer[n]; for (int i = 0; i < n; i++) o[i] = i;
            Arrays.sort(o, new Comparator<Integer>() { public int compare(Integer x, Integer y) { return q[x] < q[y] ? -1 : q[x] == q[y] ? 0 : 1; } });
            float[] b = new float[n * 3]; for (int i = 0; i < n; i++) System.arraycopy(a, o[i] * 3, b, i * 3, 3); a = b;
        }
        boolean[] keep = new boolean[n]; w.write("[");
        if (n > 1) {
            keep[0] = keep[n - 1] = true; int[] st = new int[2 * n + 4]; int sp = 0; st[sp++] = 0; st[sp++] = n - 1; double kx = Math.cos(Math.toRadians(a[0]));
            while (sp > 0) {
                int e = st[--sp], s = st[--sp]; if (e - s < 2) continue;
                double ax = a[s * 3 + 1] * kx, ay = a[s * 3], dx = a[e * 3 + 1] * kx - ax, dy = a[e * 3] - ay, L = Math.hypot(dx, dy), best = 0; int bi = -1;
                for (int i = s + 1; i < e; i++) { double x = a[i * 3 + 1] * kx - ax, y = a[i * 3] - ay; double d = L > 1e-9 ? Math.abs(x * dy - y * dx) / L : Math.hypot(x, y); if (d > best) { best = d; bi = i; } }
                if (bi > 0 && best > 0.0002) { keep[bi] = true; st[sp++] = s; st[sp++] = bi; st[sp++] = bi; st[sp++] = e; }
            }
            long la = 0, lo = 0, ld = 0; String sep = "";
            for (int i = 0; i < n; i++) if (keep[i]) {
                long A = Math.round(a[i * 3] * 1e5), B = Math.round(a[i * 3 + 1] * 1e5), D = Float.isNaN(a[i * 3 + 2]) ? ld : Math.round(a[i * 3 + 2] * 100.0);
                w.write(sep + (A - la) + "," + (B - lo) + "," + (D - ld)); sep = ","; la = A; lo = B; ld = D;
            }
        }
        w.write("]");
    }
}
