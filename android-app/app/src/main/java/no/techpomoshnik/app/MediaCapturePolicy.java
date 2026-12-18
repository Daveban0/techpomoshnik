package no.techpomoshnik.app;

import java.net.URI;

/** Only the two packaged diagnostics documents can start a single local media test. */
final class MediaCapturePolicy {
    private static final String SITE = "appassets.androidplatform.net";
    private static final String RU = "/assets/site/diagnostics.html";
    private static final String EN = "/assets/site/en/diagnostics.html";
    static final String VIDEO = "android.webkit.resource.VIDEO_CAPTURE";
    static final String AUDIO = "android.webkit.resource.AUDIO_CAPTURE";

    private MediaCapturePolicy() {}

    private static URI local(String url) {
        if (url == null) return null;
        try {
            URI uri = URI.create(url);
            return "https".equals(uri.getScheme()) && SITE.equals(uri.getRawAuthority()) ? uri : null;
        } catch (IllegalArgumentException invalid) {
            return null;
        }
    }

    static boolean isDiagnostics(String url) {
        URI page = local(url);
        return page != null && (RU.equals(page.getRawPath()) || EN.equals(page.getRawPath()));
    }

    static String allowedResource(String originUrl, String pageUrl, String[] resources) {
        URI origin = local(originUrl);
        if (origin == null || origin.getRawQuery() != null || origin.getRawFragment() != null
                || !("".equals(origin.getRawPath()) || "/".equals(origin.getRawPath()))
                || !isDiagnostics(pageUrl) || resources == null || resources.length != 1) return null;
        String requested = resources[0];
        return VIDEO.equals(requested) || AUDIO.equals(requested) ? requested : null;
    }
}
