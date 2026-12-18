package no.techpomoshnik.app;

public final class MediaCapturePolicyTest {
    private static final String BASE = "https://appassets.androidplatform.net";
    private static final String RU = BASE + "/assets/site/diagnostics.html#camera-test";
    private static final String EN = BASE + "/assets/site/en/diagnostics.html#mic-test";
    private static final String V = MediaCapturePolicy.VIDEO;
    private static final String A = MediaCapturePolicy.AUDIO;
    private static void expect(String origin, String page, String wanted, String... request) {
        String actual = MediaCapturePolicy.allowedResource(origin, page, request);
        if (!java.util.Objects.equals(actual, wanted)) throw new AssertionError(origin + " " + page);
    }
    public static void main(String[] args) {
        expect(BASE, RU, V, V);
        expect(BASE + "/", EN, A, A);
        expect(BASE, RU, null, A, V);
        expect(BASE, EN, null, A, A);
        expect(BASE, RU, null, "android.webkit.resource.PROTECTED_MEDIA_ID");
        expect(BASE, EN, null, "android.webkit.resource.MIDI_SYSEX");
        expect(BASE, RU, null);
        expect(BASE, EN, null, (String[]) null);
        expect(BASE, RU, null, (String) null);
        expect(BASE, BASE + "/assets/site/index.html", null, V);
        expect(BASE, BASE + "/assets/site/other/../diagnostics.html", null, V);
        expect(BASE, BASE + "/assets/site/%64iagnostics.html", null, V);
        expect(BASE, BASE + ":444/assets/site/diagnostics.html", null, V);
        expect(BASE, "https://daveban0.github.io/techpomoshnik/diagnostics.html", null, V);
        expect(BASE + ".example.org", RU, null, V);
        expect(BASE + ":444", RU, null, V);
        expect(BASE + "/not-an-origin", RU, null, V);
        expect(BASE + "?not-origin", RU, null, V);
        expect(BASE + "#not-origin", RU, null, V);
        expect("http://appassets.androidplatform.net", RU, null, V);
        expect("https://user@appassets.androidplatform.net", RU, null, V);
        expect("null", RU, null, V);
        expect(null, RU, null, V);
        expect(BASE, null, null, V);
        System.out.println("Only one allowlisted media resource from the exact packaged diagnostics origin and page is permitted.");
    }
}
