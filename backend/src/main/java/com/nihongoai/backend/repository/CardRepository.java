package com.nihongoai.backend.repository;

import com.nihongoai.backend.entity.CardEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface CardRepository extends JpaRepository<CardEntity, Long> {
    List<CardEntity> findByDeckId(Long deckId);
    boolean existsByDeckIdAndFrontContent(Long deckId, String frontContent);
    Optional<CardEntity> findFirstByDeckIdAndFrontContent(Long deckId, String frontContent);
}
