import java.io.*;
import java.nio.file.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.zip.GZIPOutputStream;

/** Robi z rozkładu GTFS po jednym spakowanym pliku na każdy dzień. Użycie: java Buduj rozklad.zip folder liczba_dni */
public class Buduj {
    public static void main(String[] a) throws Exception {
        File zip = new File(a[0]), dir = new File(a[1]); dir.mkdirs(); int max = Integer.parseInt(a[2]);
        DateTimeFormatter f = DateTimeFormatter.BASIC_ISO_DATE; LocalDate t = LocalDate.now(ZoneId.of("Europe/Warsaw"));
        String end = Gtfs.info(zip, "feed_end_date"), ver = Gtfs.info(zip, "feed_version");
        int made = 0;
        for (int i = 0; i < max; i++) {
            String d = t.plusDays(i).format(f), p = t.plusDays(i - 1).format(f);
            if (end.matches("\\d{8}") && d.compareTo(end) > 0) break;
            File x = new File(dir, "dzien.tmp"), g = new File(dir, d + ".gz");
            int n = Gtfs.build(zip, x, d, p, new Gtfs.Progress() { public void step(String s) { } });
            if (n == 0) { x.delete(); if (i == 0) throw new IOException("Brak pociągów na " + d); break; }
            try (OutputStream o = new GZIPOutputStream(new FileOutputStream(g))) { Files.copy(x.toPath(), o); }
            x.delete(); made++; System.out.println(d + ": " + n + " kursów, " + g.length() / 1024 + " KB");
        }
        if (made == 0) throw new IOException("Nic nie zbudowano");
        List<String> days = new ArrayList<>(); String old = t.minusDays(4).format(f);
        for (String n : dir.list()) if (n.matches("\\d{8}\\.gz")) { if (n.substring(0, 8).compareTo(old) < 0) new File(dir, n).delete(); else days.add(n.substring(0, 8)); }
        Collections.sort(days);
        String j = "{\"built\":" + System.currentTimeMillis() + ",\"feed\":\"" + ver.replaceAll("[^0-9A-Za-z .:+_-]", "") + "\",\"days\":[\"" + String.join("\",\"", days) + "\"]}";
        Files.write(new File(dir, "info.json").toPath(), j.getBytes("UTF-8")); System.out.println(j);
    }
}
