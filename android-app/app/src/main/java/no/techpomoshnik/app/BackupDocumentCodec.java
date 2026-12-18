package no.techpomoshnik.app;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;

/** Temporary, size-bounded UTF-8 data used only with Android's document picker. */
final class BackupDocumentCodec {
    static final int MAX_CHARS = 400_000;
    static final int MAX_BYTES = MAX_CHARS * 4;

    private BackupDocumentCodec() { }

    static byte[] encode(String text) throws IOException {
        if (text == null || text.isEmpty() || text.length() > MAX_CHARS) throw new IOException("size");
        ByteBuffer encoded = StandardCharsets.UTF_8.newEncoder()
                .encode(java.nio.CharBuffer.wrap(text));
        byte[] bytes = new byte[encoded.remaining()];
        encoded.get(bytes);
        return bytes;
    }

    static String read(InputStream source) throws IOException {
        if (source == null) throw new IOException("unavailable");
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int count;
        while ((count = source.read(buffer)) != -1) {
            if (count < 1 || Thread.currentThread().isInterrupted()
                    || bytes.size() + count > MAX_BYTES) throw new IOException("size");
            bytes.write(buffer, 0, count);
        }
        if (bytes.size() == 0) throw new IOException("empty");
        String text = StandardCharsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(bytes.toByteArray())).toString();
        if (text.length() > MAX_CHARS) throw new IOException("size");
        return text;
    }
}
