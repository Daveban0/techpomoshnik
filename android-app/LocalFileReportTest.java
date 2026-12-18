package no.techpomoshnik.app;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

public final class LocalFileReportTest {
    private static void check(boolean value) {
        if (!value) throw new AssertionError("Local file report check failed");
    }
    public static void main(String[] args) throws IOException {
        String host = "appassets.androidplatform.net", page = "/assets/site/file-tools.html";
        check(LocalFileReport.isFileToolsPage("https", host, -1, page));
        check(LocalFileReport.isFileToolsPage("https", host, 443, "/assets/site/en/file-tools.html"));
        check(!LocalFileReport.isFileToolsPage("https", host, 8443, page));
        check(!LocalFileReport.isFileToolsPage("https", host + ".example", -1, page));
        check(!LocalFileReport.isFileToolsPage("http", host, -1, page));
        check(!LocalFileReport.isFileToolsPage("https", host, -1, page + "/foo"));
        check(!LocalFileReport.isFileToolsPage("https", host, -1, "/assets/site/%66ile-tools.html"));
        byte[] abc = "abc".getBytes(StandardCharsets.US_ASCII);
        check(Arrays.equals(abc, LocalFileReport.readPrefix(new ByteArrayInputStream(abc))));
        ByteArrayInputStream longPrefix = new ByteArrayInputStream(new byte[1000]);
        check(LocalFileReport.readPrefix(longPrefix).length == 32 && longPrefix.available() == 968);
        check(LocalFileReport.sha256(new ByteArrayInputStream(abc), 3)
              .equals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"));
        check(LocalFileReport.sha256(new ByteArrayInputStream(new byte[0]), 0)
              .equals("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"));
        ByteArrayInputStream overflow = new ByteArrayInputStream(new byte[1000]);
        try {
            LocalFileReport.sha256(overflow, 3);
            throw new AssertionError("read past size bound");
        } catch(IOException expected) { check(overflow.available() == 996); }
        System.out.println("Android local file route, bounded prefix and SHA-256 verified.");
    }
}
