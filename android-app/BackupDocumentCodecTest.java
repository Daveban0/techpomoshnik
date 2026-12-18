package no.techpomoshnik.app;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

public final class BackupDocumentCodecTest {
    private static void mustReject(Probe probe) throws Exception {
        try {
            probe.run();
            throw new AssertionError("Invalid input accepted");
        } catch (IOException expected) { }
    }
    private interface Probe { void run() throws Exception; }
    private static String read(byte[] bytes) throws IOException {
        return BackupDocumentCodec.read(new ByteArrayInputStream(bytes));
    }
    public static void main(String[] args) throws Exception {
        String multilingualJson = "\uFEFF{\"note\":\"Тест 😀 \\n <script>\"}";
        if (!multilingualJson.equals(read(BackupDocumentCodec.encode(multilingualJson)))) {
            throw new AssertionError("UTF-8 data was changed");
        }
        String exact = "例".repeat(BackupDocumentCodec.MAX_CHARS);
        if (!exact.equals(read(BackupDocumentCodec.encode(exact)))) throw new AssertionError("at limit");
        mustReject(() -> read(new byte[0]));
        mustReject(() -> BackupDocumentCodec.read(null));
        mustReject(() -> read(new byte[]{(byte)0xC0, (byte)0xAF}));
        mustReject(() -> read(new byte[BackupDocumentCodec.MAX_BYTES + 1]));
        mustReject(() -> read((exact + "a").getBytes(StandardCharsets.UTF_8)));
        mustReject(() -> BackupDocumentCodec.encode(exact + "a"));
        mustReject(() -> BackupDocumentCodec.encode("\uD800"));
        Thread.currentThread().interrupt();
        mustReject(() -> read(new byte[]{1}));
        Thread.interrupted();
        System.out.println("Native backup UTF-8, strict decoding, byte/character bounds and cancellation passed.");
    }
}
