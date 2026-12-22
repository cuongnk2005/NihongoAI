package com.nihongoai.backend.pvp;

import com.nihongoai.backend.entity.VocabularyEntity;
import com.nihongoai.backend.repository.VocabularyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import java.time.Clock;
import java.util.ArrayList;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PvpServiceTest {
    VocabularyRepository repository;
    Clock clock;
    PvpService service;
    PvpService.Session host, guest;
    long time;
    @BeforeEach void setup() {
        repository = mock(VocabularyRepository.class); clock = mock(Clock.class);
        time = 100000; when(clock.millis()).thenAnswer(i -> time);
        var words = new ArrayList<VocabularyEntity>();
        for (int i = 0; i < 8; i++) {
            var word = new VocabularyEntity(); word.setWord("単語" + i); word.setMeaningVi("Nghĩa " + i); words.add(word);
        }
        when(repository.findAll()).thenReturn(words); service = new PvpService(repository, clock);
        host = service.create("Chủ phòng", 5); guest = service.join(host.room().code(), "Khách");
    }
    int correct(PvpService.View view) {
        String prompt = view.question().word();
        String answer = view.question().type().equals("VIETNAMESE_TO_JAPANESE")
            ? "単語" + prompt.substring("Nghĩa ".length()) : "Nghĩa " + prompt.substring(2);
        return view.question().options().indexOf(answer);
    }
    @Test void roomMembershipAndHostControl() {
        assertNull(host.room().question());
        assertThrows(ResponseStatusException.class, () -> service.join(host.room().code(), "Thứ ba"));
        assertThrows(ResponseStatusException.class, () -> service.start(host.room().code(), guest.token()));
        assertThrows(ResponseStatusException.class, () -> service.state(host.room().code(), "wrong-token"));
    }
    @Test void speedScoringHiddenAnswersAndDuplicateProtection() {
        var view = service.start(host.room().code(), host.token()); int choice = correct(view);
        assertNull(view.question().correct());
        var first = service.answer(view.code(), host.token(), 1, choice);
        assertEquals(choice, first.players().get(0).choice()); assertEquals(0L, first.players().get(0).elapsedMs());
        assertEquals(0, first.players().get(0).score());
        var opponentView = service.state(view.code(), guest.token());
        assertNull(opponentView.players().get(0).choice());
        assertNull(opponentView.players().get(0).elapsedMs());
        assertNull(opponentView.question().correct());
        assertThrows(ResponseStatusException.class, () -> service.answer(view.code(), host.token(), 1, choice));
        time += 7500;
        var result = service.answer(view.code(), guest.token(), 1, choice);
        assertEquals("REVEAL", result.phase()); assertEquals(choice, result.question().correct());
        assertEquals(1000, result.players().get(0).score()); assertEquals(750, result.players().get(1).score());
        time += 5000; var next = service.state(view.code(), host.token());
        assertEquals(2, next.round()); assertFalse(next.players().get(0).answered());
        assertThrows(ResponseStatusException.class, () -> service.answer(view.code(), host.token(), 1, choice));
    }
    @Test void timeoutRejectsLateAnswerAndFinishesMatch() {
        var view = service.start(host.room().code(), host.token());
        for (int i = 1; i <= 5; i++) {
            time += 15000;
            int round = i;
            assertThrows(ResponseStatusException.class, () -> service.answer(host.room().code(), host.token(), round, 0));
            assertEquals("REVEAL", service.state(view.code(), host.token()).phase());
            time += 5000; view = service.state(view.code(), host.token());
        }
        assertEquals("FINISHED", view.phase()); assertEquals(0, view.players().get(0).score());
    }
    @Test void invalidBankAndNamesAreRejected() {
        when(repository.findAll()).thenReturn(new ArrayList<>());
        assertThrows(ResponseStatusException.class, () -> service.create("Host", 5));
        assertThrows(ResponseStatusException.class, () -> service.create(" ", 5));
        assertThrows(ResponseStatusException.class, () -> service.create("Host", 999));
    }

    @Test void diagnosticsDistinguishMissingExpiredAndInvalidSessionWithoutTokens() {
        var logger = (ch.qos.logback.classic.Logger) org.slf4j.LoggerFactory.getLogger(PvpService.class);
        var appender = new ch.qos.logback.core.read.ListAppender<ch.qos.logback.classic.spi.ILoggingEvent>();
        appender.start(); logger.addAppender(appender);
        try {
            assertThrows(ResponseStatusException.class, () -> service.state("ZZZZZZ", host.token()));
            assertThrows(ResponseStatusException.class, () -> service.state(host.room().code(), "private-token"));
            time += 3600001;
            assertThrows(ResponseStatusException.class, () -> service.state(host.room().code(), host.token()));
            var messages = appender.list.stream().map(ch.qos.logback.classic.spi.ILoggingEvent::getFormattedMessage).toList();
            assertTrue(messages.stream().anyMatch(m -> m.contains("pvp_room_missing") && m.contains("operation=state") && m.contains("room=ZZZZZZ")));
            assertTrue(messages.stream().anyMatch(m -> m.contains("pvp_room_expired") && m.contains("idleMs=3600001") && m.contains("ttlMs=3600000")));
            assertTrue(messages.stream().anyMatch(m -> m.contains("pvp_session_invalid")));
            assertTrue(messages.stream().allMatch(m -> m.contains("instance=")));
            assertTrue(messages.stream().noneMatch(m -> m.contains(host.token()) || m.contains("private-token")));
        } finally {
            logger.detachAppender(appender); appender.stop();
        }
    }
}
