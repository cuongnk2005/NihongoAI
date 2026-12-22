package com.nihongoai.backend.pvp;

import com.nihongoai.backend.entity.VocabularyEntity;
import com.nihongoai.backend.repository.VocabularyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import java.time.Clock;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PvpQuizTest {
    PvpService service;
    PvpService.Session host, first, second;
    long time = 100000;
    @BeforeEach void setup() {
        var repo = mock(VocabularyRepository.class); var clock = mock(Clock.class);
        when(clock.millis()).thenAnswer(i -> time);
        var bank = new ArrayList<VocabularyEntity>();
        for (int i = 0; i < 8; i++) {
            var v = new VocabularyEntity(); v.setWord("単語" + i); v.setMeaningVi("Meaning " + i); bank.add(v);
        }
        when(repo.findAll()).thenReturn(bank); service = new PvpService(repo, clock);
        host = service.create("Host", 5, "QUIZ", "owl", 30);
        first = service.join(host.room().code(), "First", "cat");
        second = service.join(host.room().code(), "Second", "panda");
    }
    int correct(PvpService.View view) {
        String prompt = view.question().word();
        String answer = view.question().type().equals("VIETNAMESE_TO_JAPANESE")
            ? "単語" + prompt.substring(8) : "Meaning " + prompt.substring(2);
        return view.question().options().indexOf(answer);
    }
    @Test void hostCanPlayButGuestsCannotControlQuiz() {
        assertEquals(2, second.room().you()); assertEquals("panda", second.room().players().get(2).avatar());
        assertThrows(ResponseStatusException.class, () -> service.start(host.room().code(), first.token()));
        var view = service.start(host.room().code(), host.token());
        assertEquals(time + 30000, view.deadline());
        int answer = correct(view);
        var answered = service.answer(view.code(), host.token(), 1, answer);
        assertTrue(answered.players().get(0).answered());
        assertNull(answered.question().correct());
        assertThrows(ResponseStatusException.class, () -> service.answer(view.code(), host.token(), 1, answer));
        assertThrows(ResponseStatusException.class, () -> service.next(view.code(), first.token(), 1, "PLAYING"));
        assertThrows(ResponseStatusException.class, () -> service.setPaused(view.code(), first.token(), 1, "PLAYING", true));
        assertThrows(ResponseStatusException.class, () -> service.kick(view.code(), first.token(), 2));
    }
    @Test void pauseFreezesQuestionTimingAndScoring() {
        var view = service.start(host.room().code(), host.token());
        String code = view.code();
        time += 10000;
        var paused = service.setPaused(code, host.token(), 1, "PLAYING", true);
        assertEquals(20000, paused.deadline() - paused.pausedAt());
        time += 45000;
        var guest = service.state(code, first.token());
        assertEquals("PLAYING", guest.phase());
        assertEquals(paused.pausedAt(), guest.pausedAt());
        assertThrows(ResponseStatusException.class, () -> service.answer(code, first.token(), 1, correct(view)));
        assertThrows(ResponseStatusException.class, () -> service.next(code, host.token(), 1, "PLAYING"));
        var resumed = service.setPaused(code, host.token(), 1, "PLAYING", false);
        assertNull(resumed.pausedAt());
        assertEquals(time + 20000, resumed.deadline());
        service.answer(code, first.token(), 1, correct(view));
        var reveal = service.next(code, host.token(), 1, "PLAYING");
        assertEquals(833, reveal.players().get(1).score());
        assertEquals(10000L, reveal.players().get(1).elapsedMs());
    }
    @Test void pauseFreezesAutomaticAdvanceAfterReveal() {
        String code = service.start(host.room().code(), host.token()).code();
        service.next(code, host.token(), 1, "PLAYING");
        time += 1000;
        service.setPaused(code, host.token(), 1, "REVEAL", true);
        time += 20000;
        assertEquals("REVEAL", service.state(code, first.token()).phase());
        assertEquals(time + 4000, service.setPaused(code, host.token(), 1, "REVEAL", false).nextAt());
        time += 3999;
        assertEquals("REVEAL", service.state(code, first.token()).phase());
        time++;
        assertEquals(2, service.state(code, first.token()).round());
    }
    @Test void kickRevokesSessionWithoutRenumberingRemainingPlayersOrAdvancingPausedGame() {
        var view = service.start(host.room().code(), host.token());
        String code = view.code();
        int answer = correct(view);
        assertThrows(ResponseStatusException.class, () -> service.kick(code, host.token(), host.room().you()));
        service.answer(code, host.token(), 1, answer);
        service.answer(code, second.token(), 1, answer);
        service.setPaused(code, host.token(), 1, "PLAYING", true);
        var kicked = service.kick(code, host.token(), first.room().you());
        assertEquals(List.of(0, 2), kicked.players().stream().map(PvpService.PlayerView::id).toList());
        assertEquals("PLAYING", kicked.phase());
        assertEquals(401, assertThrows(ResponseStatusException.class, () -> service.state(code, first.token())).getStatusCode().value());
        assertThrows(ResponseStatusException.class, () -> service.answer(code, first.token(), 1, answer));
        assertEquals(2, service.state(code, second.token()).you());
        assertEquals("REVEAL", service.setPaused(code, host.token(), 1, "PLAYING", false).phase());
        assertEquals(3, service.join(code, "New guest", "cat").room().you());
    }
    @Test void lateGuestSharesCurrentDeadlineStartsAtZeroAndOnlyReviewsJoinedRounds() {
        String code = service.start(host.room().code(), host.token()).code();
        service.next(code, host.token(), 1, "PLAYING");
        time += 6000;
        var current = service.state(code, host.token());
        time += 10000;
        var late = service.join(code, "Late", "cat");
        assertEquals(2, late.room().round());
        assertEquals("PLAYING", late.room().phase());
        assertEquals(current.deadline(), late.room().deadline());
        assertEquals(current.question(), late.room().question());
        assertEquals(0, late.room().players().get(3).score());
        service.answer(code, late.token(), 2, correct(late.room()));
        var reveal = service.next(code, host.token(), 2, "PLAYING");
        assertEquals(833, reveal.players().get(3).score());
        service.next(code, host.token(), 2, "REVEAL");
        service.next(code, host.token(), 2, "RANKING");
        for (int round = 3; round <= 5; round++) {
            service.next(code, host.token(), round, "PLAYING");
            service.next(code, host.token(), round, "REVEAL");
            service.next(code, host.token(), round, "RANKING");
        }
        assertEquals(List.of(2, 3, 4, 5), service.state(code, late.token()).review().stream().map(PvpService.ReviewItem::round).toList());
        assertThrows(ResponseStatusException.class, () -> service.join(code, "Too late", "cat"));
    }
    @Test void waitsForAllPlayersAndHostControlsEveryTransition() {
        var view = service.start(host.room().code(), host.token()); int answer = correct(view);
        var partial = service.answer(view.code(), first.token(), 1, answer);
        assertEquals("PLAYING", partial.phase()); assertEquals(0L, partial.players().get(1).elapsedMs());
        assertEquals(answer, partial.players().get(1).choice());
        var hostView = service.state(view.code(), host.token());
        assertNull(hostView.players().get(1).choice()); assertNull(hostView.players().get(1).elapsedMs());
        assertEquals(0, partial.players().get(1).score());
        time += 15000;
        var reveal = service.answer(view.code(), second.token(), 1, answer);
        assertEquals("PLAYING", reveal.phase());
        reveal = service.answer(view.code(), host.token(), 1, answer);
        assertEquals("REVEAL", reveal.phase()); assertEquals(1000, reveal.players().get(1).score());
        assertEquals(750, reveal.players().get(0).score());
        assertEquals(15000L, reveal.players().get(0).elapsedMs());
        assertEquals(750, reveal.players().get(2).score()); assertEquals(15000L, reveal.players().get(2).elapsedMs());
        time += 1000;
        assertEquals("REVEAL", service.state(view.code(), first.token()).phase());
        var ranking = service.next(view.code(), host.token(), 1, "REVEAL");
        assertEquals("RANKING", ranking.phase());
        assertThrows(ResponseStatusException.class, () -> service.next(view.code(), host.token(), 1, "REVEAL"));
        assertThrows(ResponseStatusException.class, () -> service.answer(view.code(), first.token(), 1, answer));
        var next = service.next(view.code(), host.token(), 1, "RANKING");
        assertEquals(2, next.round()); assertEquals("PLAYING", next.phase());
        assertFalse(next.players().get(1).answered()); assertNull(next.question().correct());
        assertEquals(1000, next.players().get(1).score());
    }
    @Test void quizAutomaticallyAdvancesUnlessHostOpensRanking() {
        var view = service.start(host.room().code(), host.token());
        service.next(view.code(), host.token(), 1, "PLAYING");
        time += 4999;
        assertEquals("REVEAL", service.state(view.code(), first.token()).phase());
        time += 1;
        var next = service.state(view.code(), first.token());
        assertEquals(2, next.round()); assertEquals("PLAYING", next.phase());
        service.next(view.code(), host.token(), 2, "PLAYING");
        service.next(view.code(), host.token(), 2, "REVEAL");
        time += 60000;
        var paused = service.state(view.code(), first.token());
        assertEquals("RANKING", paused.phase()); assertEquals(2, paused.round());
        assertEquals("PLAYING", service.next(view.code(), host.token(), 2, "RANKING").phase());
    }
    @Test void hostCanEndQuestionEarlyAndCompleteMatchWithTimeouts() {
        var view = service.start(host.room().code(), host.token());
        for (int round = 1; round <= 5; round++) {
            if (round == 1) service.next(view.code(), host.token(), round, "PLAYING");
            else { time += 30000; assertEquals("REVEAL", service.state(view.code(), first.token()).phase()); }
            var reveal = service.state(view.code(), first.token());
            assertNull(reveal.players().get(1).elapsedMs()); assertEquals(0, reveal.players().get(1).score());
            service.next(view.code(), host.token(), round, "REVEAL");
            view = service.next(view.code(), host.token(), round, "RANKING");
        }
        assertEquals("FINISHED", view.phase());
    }
    @Test void validatesSettingsAndEnforcesFiftyPlayerLimit() {
        assertThrows(ResponseStatusException.class, () -> service.create("Host", 5, "INVALID", "cat", 15));
        assertThrows(ResponseStatusException.class, () -> service.create("Host", 5, "QUIZ", "invalid", 15));
        assertThrows(ResponseStatusException.class, () -> service.create("Host", 5, "QUIZ", "cat", 0));
        for (int i = 2; i < 50; i++) service.join(host.room().code(), "Player " + i, "fox");
        assertEquals(51, service.state(host.room().code(), host.token()).players().size());
        assertThrows(ResponseStatusException.class, () -> service.join(host.room().code(), "Extra", "cat"));
    }
}
